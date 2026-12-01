import type { ToolPageText } from '../shared/site/ToolPageText';

export const PHOTOS_PAGE: ToolPageText = {
  article: 'how-the-photo-location-map-works',
  title: 'Photo location map: see where your photos were taken | MapShowcase',
  description:
    'Choose photos or a folder to see where each was taken, from the GPS data inside them. Reads JPEG, HEIC, PNG, WebP and RAW. Nothing is uploaded.',
  quickSteps: ['Choose your photos', 'See them on the map', 'Save the places'],
  steps: [
    'Press “Choose photos” or “Choose a folder”, or drop files on the panel.',
    'Photos with a position appear as dots, listed in the order they were taken.',
    'Click a dot or a name to find it. Point at a dot for its name and time.',
    'Tick “Join them in the order taken” to see the way you went.',
    'Save the places as GeoJSON, KML, GPX or CSV. The pictures themselves are not in these files.',
  ],
  figures: [
    {
      name: 'photos',
      alt: 'A world map with dots where example photos were taken, and a list of them with times',
      caption: 'The example trip: each dot is a photo, listed by the time it was taken.',
    },
  ],
  method:
    'Your browser reads only the metadata at the start of each file, finds the EXIF block that cameras write, and takes the position, time and small preview picture from it.',
  faq: [
    {
      question: 'Are my photos uploaded?',
      answer:
        'No. They are read on your device. The street map behind the dots is loaded for the area they are in; choose the “None (private)” map style if even that matters.',
    },
    {
      question: 'Why do some photos have no position?',
      answer:
        'Location may have been off, or removed: many apps and websites strip it when sharing, and screenshots have none.',
    },
    {
      question: 'How do I keep my location out of photos I share?',
      answer: 'Turn off location for the camera, or remove it when sharing; most phones offer this in the share sheet.',
    },
  ],
};
