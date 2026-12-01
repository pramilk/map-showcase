import { type DragEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ProgressStatus } from '../../../shared/components/ProgressStatus';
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
import { PHOTO_LAYER_ID, photoOverlay } from './photoOverlay';
import { Thumbnail } from './Thumbnail';

const MAX_LISTED = 200;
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

  const read = async (chosen: readonly File[]) => {
    if (chosen.length === 0) return;
    const mine = ++run.current;
    const started = Date.now();
    setSelected(null);
    setSkipped(null);
    setProgress({ done: 0, total: chosen.length, seconds: 0 });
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
    const result = await scanPhotos(sources, {
      isCancelled: () => run.current !== mine,
      onProgress: ({ done, total }) => {
        if (run.current === mine) setProgress({ done, total, seconds: Math.floor((Date.now() - started) / 1000) });
      },
    });
    if (run.current !== mine) return;
    // A result's id is its place among the files with a photo's extension.
    const { isPhotoName } = await import('../domain/photoExif');
    const candidates = chosen.filter((file) => isPhotoName(file.name));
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
      panel={
        <>
          <div data-started={photos.length > 0 || progress !== null}>{children}</div>
          <section
            aria-label="Photos"
            className="flex flex-col gap-3 border-t border-line pt-4"
            onDragOver={(event) => event.preventDefault()}
            onDrop={drop}
          >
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
              <label className={`${BUTTON} flex items-center justify-center`}>
                Choose a folder
                <input
                  type="file"
                  // Not yet in React's types, though browsers have it.
                  {...{ webkitdirectory: '' }}
                  disabled={!ready}
                  className="sr-only"
                  onChange={(event) => {
                    choose(event.target.files);
                    event.target.value = '';
                  }}
                />
              </label>
            </div>
            <p className="text-xs text-muted">
              Your photos are read on this device. They are not uploaded, and nothing about them goes in the page
              address.
            </p>
            {photos.length === 0 && !progress && (
              <button type="button" disabled={!ready} className={BUTTON} onClick={example}>
                Show an example trip
              </button>
            )}
            {progress && (
              <ProgressStatus
                label={`Reading photo ${Math.min(progress.done + 1, progress.total)} of ${progress.total}`}
                seconds={progress.seconds}
                done={progress.done}
                total={progress.total}
              />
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
