import { type DragEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { MapProgress } from '../../../shared/components/MapProgress';
import { Workspace } from '../../../shared/components/Workspace';
import { GEO_OUTPUT_FORMATS, type GeoOutputFormat, writeGeoOutput } from '../../../shared/geodata/geoWriters';
import { type BasemapId, DEFAULT_BASEMAP } from '../../../shared/map/basemaps';
import { MapCanvas } from '../../../shared/map/MapCanvas';
import type { MapSurface } from '../../../shared/map/MapSurface';
import { WORLD_CAMERA } from '../../../shared/map/worldCamera';
import { DISTANCE_UNITS, formatDistance } from '../../../shared/path/distanceUnits';
import { useDistanceUnit } from '../../../shared/settings/useDistanceUnit';
import { saveText } from '../../../shared/svgmap/saveImage';
import {
  EXAMPLE_PHOTOS,
  exportCollection,
  formatTaken,
  isLocated,
  type PhotoEntry,
  scanPhotos,
  sortByTaken,
  summarise,
} from '../domain/photoMap';
import { directoryPicker, filesIn } from '../services/folderFiles';
import { PHOTO_LAYER_ID, photoOverlay } from './photoOverlay';
import { Thumbnail } from './Thumbnail';

const MAX_LISTED = 200;
/** How often the bar is redrawn while photos are read. */
const PROGRESS_EVERY_MS = 120;
const EXPORTS: GeoOutputFormat[] = ['geojson', 'kml', 'gpx', 'csv'];
const BUTTON = 'min-h-11 cursor-pointer rounded-xl border border-line px-3 text-sm font-semibold hover:bg-tint';

export function PhotoWorkspace({ children }: { children: ReactNode }) {
  const unit = useDistanceUnit();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [basemap, setBasemap] = useState<BasemapId>(DEFAULT_BASEMAP);
  const [surface, setSurface] = useState<MapSurface | null>(null);

  const [photos, setPhotos] = useState<readonly PhotoEntry[]>([]);
  /** The files behind the photos, by id; they stay on this device and are only read from. */
  const files = useRef(new Map<number, File>());
  const [skipped, setSkipped] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; seconds: number } | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [route, setRoute] = useState(false);
  const run = useRef(0);
  /** The folder question is asked in the page's own window first: the browser's own says "upload", which this is not. */
  const [asking, setAsking] = useState(false);
  /** True from the folder being chosen until the browser has listed what is in it, which can take a while. */
  /** How many files the folder has shown so far, while it is being listed. */
  const [listing, setListing] = useState<number | null>(null);
  const listingRun = useRef<AbortController | null>(null);
  /** Set when listing is cancelled, so that a folder the browser still delivers is not read. */
  const ignoreFolder = useRef(false);
  const folder = useRef<HTMLInputElement>(null);

  // A folder window that is dismissed says so, which is the only way to know that nothing is coming.
  useEffect(() => {
    const input = folder.current;
    const stop = () => setListing(null);
    input?.addEventListener('cancel', stop);
    return () => input?.removeEventListener('cancel', stop);
  }, []);

  const read = async (chosen: readonly File[]) => {
    setListing(null);
    if (chosen.length === 0) return;
    const mine = ++run.current;
    const started = Date.now();
    setSelected(null);
    setSkipped(null);
    // A folder holds many files that are not photos; the bar counts only the photos.
    const { isPhotoName } = await import('../domain/photoExif');
    const candidates = chosen.filter((file) => isPhotoName(file.name));
    setProgress({ done: 0, total: candidates.length, seconds: 0 });
    const sources = chosen.map((file) => ({
      name: file.name,
      // Only files chosen as part of a folder have a path, and not every browser gives one at all.
      folder: (file.webkitRelativePath || '').split('/').slice(0, -1).join('/'),
      size: file.size,
      reader: () => ({
        size: file.size,
        read: async (offset: number, length: number) =>
          new Uint8Array(await file.slice(offset, offset + length).arrayBuffer()),
      }),
    }));
    // Drawing the bar for every one of tens of thousands of photos would leave the page no time to paint it.
    let shown = 0;
    const result = await scanPhotos(sources, {
      isCancelled: () => run.current !== mine,
      onProgress: ({ done, total }) => {
        const now = Date.now();
        if (run.current !== mine || (now - shown < PROGRESS_EVERY_MS && done < total)) return;
        shown = now;
        setProgress({ done, total, seconds: Math.floor((now - started) / 1000) });
      },
    });
    if (run.current !== mine) return;
    // A result's id is its place among the files with a photo's extension.
    files.current = new Map(candidates.map((file, id) => [id, file]));
    setPhotos(result.photos);
    setProgress(null);
    const without = result.photos.filter((photo) => !isLocated(photo)).length;
    setSkipped(
      [
        without && `${without} without a position`,
        result.unreadable.length && `${result.unreadable.length} could not be read`,
        result.notPhotos && `${result.notPhotos} not photos`,
      ]
        .filter(Boolean)
        .join(', ') || null,
    );
  };

  /** Stops reading photos; those read so far are not kept. */
  const stopReading = () => {
    run.current++;
    setProgress(null);
  };
  const cancelListing = () => {
    listingRun.current?.abort();
    listingRun.current = null;
    ignoreFolder.current = true;
    setListing(null);
  };

  const located = useMemo(() => sortByTaken(photos.filter(isLocated)), [photos]);
  const timed = useMemo(() => located.filter((photo) => photo.meta.taken !== null), [located]);
  const summary = useMemo(() => summarise(photos), [photos]);

  const show = useCallback(
    (list: readonly PhotoEntry[]) =>
      surface?.fitTo(
        list.map(({ meta }) => ({ lat: meta.lat ?? 0, lon: meta.lon ?? 0 })),
        16,
      ),
    [surface],
  );
  useEffect(() => {
    if (located.length > 0) show(located);
  }, [located, show]);

  useEffect(() => {
    surface?.setOverlay(photoOverlay(located, selected, route ? timed : []));
  }, [surface, located, selected, route, timed]);

  useEffect(() => {
    if (!surface) return;
    const stops = [
      surface.onFeatureClick([PHOTO_LAYER_ID], setSelected),
      surface.onPointerOver(PHOTO_LAYER_ID, (point, index) => {
        const photo = index === undefined ? undefined : located[index];
        surface.setPopup(
          point && photo
            ? { point, title: photo.name, rows: [['Taken', formatTaken(photo.meta.taken, photo.meta.offset)]] }
            : null,
        );
      }),
    ];
    return () => {
      for (const stop of stops) stop();
      surface.setPopup(null);
    };
  }, [surface, located]);

  const drop = (event: DragEvent) => {
    event.preventDefault();
    void read([...event.dataTransfer.files]);
  };
  const choose = (list: FileList | null) => void read([...(list ?? [])]);
  const clear = () => {
    run.current++;
    files.current = new Map();
    setPhotos([]);
    setSelected(null);
    setSkipped(null);
    setProgress(null);
  };
  const example = () => {
    clear();
    setPhotos(EXAMPLE_PHOTOS);
  };
  const save = (format: GeoOutputFormat) => {
    const { extension, mimeType } = GEO_OUTPUT_FORMATS[format];
    saveText(writeGeoOutput(exportCollection(located), format).text, `photo-places.${extension}`, mimeType);
  };

  const listed = located.slice(0, MAX_LISTED);

  return (
    <Workspace
      progress={
        progress ? (
          <MapProgress
            label={`Reading photo ${Math.min(progress.done + 1, progress.total)} of ${progress.total}`}
            seconds={progress.seconds}
            done={progress.done}
            total={progress.total}
            onCancel={stopReading}
          />
        ) : listing !== null ? (
          <MapProgress
            label={
              listing > 0
                ? `Looking through the folder: ${listing.toLocaleString()} files found`
                : 'Looking through the folder. A large folder can take a minute.'
            }
            onCancel={cancelListing}
          />
        ) : null
      }
      panel={
        <>
          <div data-started={photos.length > 0 || progress !== null}>{children}</div>
          <section
            aria-label="Photos"
            className="flex flex-col gap-3 border-t border-line pt-4"
            onDragOver={(event) => event.preventDefault()}
            onDrop={drop}
          >
            <ConfirmDialog
              open={asking}
              title="Choose a folder of photos"
              confirm="Choose a folder"
              onCancel={() => setAsking(false)}
              onConfirm={() => {
                setAsking(false);
                const pick = directoryPicker();
                ignoreFolder.current = false;
                if (!pick) {
                  setListing(0);
                  folder.current?.click();
                  return;
                }
                // The browser's own folder window asks to "view" the files; it says nothing of uploading.
                pick({ mode: 'read' })
                  .then((chosen) => {
                    const run = new AbortController();
                    listingRun.current = run;
                    setListing(0);
                    return filesIn(chosen, setListing, run.signal);
                  })
                  .then((found) => void read(found))
                  .catch(() => setListing(null));
              }}
            >
              <p>
                Your browser will ask to let this page see the files in the folder you choose. Some browsers word that
                as “upload”, which is only their word for letting this page open them.
              </p>
              <p className="font-medium text-ink">
                Nothing is sent over the internet, to this site or anyone else. The photos are read inside this browser
                tab, on your device, and are forgotten when you leave the page.
              </p>
            </ConfirmDialog>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-accent px-3 text-sm font-semibold text-on-accent has-focus-visible:outline-2">
                Choose photos
                <input
                  type="file"
                  multiple
                  accept="image/*,.heic,.heif,.dng,.cr2,.nef,.arw"
                  disabled={!ready}
                  className="sr-only"
                  onChange={(event) => {
                    choose(event.target.files);
                    event.target.value = '';
                  }}
                />
              </label>
              <button type="button" disabled={!ready} className={BUTTON} onClick={() => setAsking(true)}>
                Choose a folder
              </button>
              <input
                ref={folder}
                type="file"
                // Not yet in React's types, though browsers have it.
                {...{ webkitdirectory: '' }}
                disabled={!ready}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  if (!ignoreFolder.current) choose(event.target.files);
                  ignoreFolder.current = false;
                  event.target.value = '';
                }}
              />
            </div>
            <p className="text-xs text-muted">
              Your photos are read in this browser, on your device. They are not uploaded to the internet, and nothing
              about them goes in the page address.
            </p>
            {photos.length === 0 && !progress && (
              <button type="button" disabled={!ready} className={BUTTON} onClick={example}>
                Show an example trip
              </button>
            )}
            {photos.length > 0 && (
              <div role="status" className="rounded-xl bg-tint px-4 py-3 text-sm">
                <p className="font-display text-lg font-bold">
                  {summary.located} of {summary.photos} photos placed
                </p>
                {summary.first && (
                  <p className="text-muted">
                    {formatTaken(summary.first)} to {formatTaken(summary.last)}
                  </p>
                )}
                {summary.routeLength > 0 && (
                  <p className="text-muted">
                    {formatDistance(summary.routeLength, unit)} from first to last, in straight lines
                  </p>
                )}
                {skipped && <p className="text-muted">{skipped}.</p>}
              </div>
            )}
            {located.length > 0 && (
              <>
                <label className="flex min-h-10 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4.5 accent-accent"
                    checked={route}
                    onChange={(event) => setRoute(event.target.checked)}
                  />
                  Join them in the order taken
                </label>
                <ul aria-label="Placed photos" className="max-h-80 overflow-y-auto">
                  {listed.map((photo, index) => (
                    <li key={photo.id}>
                      <button
                        type="button"
                        aria-pressed={index === selected}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg p-1.5 text-left text-sm hover:bg-tint aria-pressed:bg-tint"
                        onClick={() => {
                          setSelected(index);
                          show([photo]);
                        }}
                      >
                        <Thumbnail file={files.current.get(photo.id)} at={photo.meta.thumbnail} />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{photo.name}</span>
                          <span className="block text-xs text-muted">
                            {formatTaken(photo.meta.taken, photo.meta.offset)}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {located.length > MAX_LISTED && (
                  <p className="text-xs text-muted">
                    The first {MAX_LISTED} are listed. All {located.length} are on the map.
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span>Save the places as</span>
                  {EXPORTS.map((format) => (
                    <button key={format} type="button" className={BUTTON} onClick={() => save(format)}>
                      {GEO_OUTPUT_FORMATS[format].label}
                    </button>
                  ))}
                </div>
              </>
            )}
            {photos.length > 0 && (
              <button
                type="button"
                className="min-h-11 self-end text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
                onClick={clear}
              >
                Clear
              </button>
            )}
          </section>
        </>
      }
      map={
        ready && (
          <MapCanvas
            basemap={basemap}
            onBasemapChange={setBasemap}
            scaleUnit={DISTANCE_UNITS[unit].scale}
            camera={WORLD_CAMERA}
            panelBeside
            label="Map"
            onSurface={setSurface}
          />
        )
      }
    />
  );
}
