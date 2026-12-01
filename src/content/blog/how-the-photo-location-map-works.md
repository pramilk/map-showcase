---

title: How the photo location map reads where you were
description: How a camera writes position and time inside a picture, how to read it without uploading anything, and how to remove it.
published: 2026-11-30
group: tools
---

Most phone photos carry the place they were taken, inside the file. The [photo location map](/photo-location-map/) reads it on your device and shows it.

## EXIF: notes inside the picture

Cameras write a block of notes called **EXIF** alongside the image: the time, the camera, its settings and, if location is on, the position.

![A JPEG file: the EXIF block near the start holds the time, the GPS position and a small preview, before the picture data](/blog-media/photo-file.svg)

## Finding the position

<step-through>
  <img src="/blog-media/photo-steps-1.svg" alt="Read the first bytes to tell what kind of file it is" />
  <img src="/blog-media/photo-steps-2.svg" alt="Walk the file's parts to the EXIF block" />
  <img src="/blog-media/photo-steps-3.svg" alt="Follow its table to the GPS entries" />
  <img src="/blog-media/photo-steps-4.svg" alt="Turn degrees, minutes and seconds into decimal degrees" />
</step-through>

1. The first bytes say whether it is JPEG, HEIC, PNG, WebP or a RAW format, whatever the name says.
2. Each format wraps EXIF differently; the reader walks its parts to find the block, reading only those bytes.
3. The block is a small table of numbered entries, the layout TIFF images use. One points to a second table for GPS.
4. Position is stored as degrees, minutes and seconds as fractions, with a letter for the hemisphere: 47° 36′ 35″ N becomes 47.6097.

The time is written as the camera’s local time, with the offset from UTC only if the camera recorded it. A small preview picture is stored in the same block, which is why the list can show thumbnails without decoding full photos.

## Privacy

A photo sent as a file can reveal where you live. Many services strip the position when you upload, many do not, and email and file sharing keep it. Turn location off for the camera, or remove it when sharing.

Here nothing leaves your device: the files are read in the page, and only the street map for the area is requested.

## Limits

Positions are as good as the phone’s fix at that moment, often a few metres outdoors and much worse indoors. Photos without GPS entries cannot be placed.

## The code

The source is open:

- [Reading EXIF](https://github.com/pramilk/map-showcase/blob/main/src/features/photos/domain/photoExif.ts)
- [Going through many photos](https://github.com/pramilk/map-showcase/blob/main/src/features/photos/domain/photoMap.ts)
