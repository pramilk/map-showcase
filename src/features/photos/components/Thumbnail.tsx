import { useEffect, useState } from 'react';

interface Props {
  file: File | undefined;
  at: { offset: number; length: number } | null;
}

/** The small picture a camera stores inside a photo. It is read from the file on this device and shown from memory. */
export function Thumbnail({ file, at }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file || !at) return;
    const made = URL.createObjectURL(new Blob([file.slice(at.offset, at.offset + at.length)], { type: 'image/jpeg' }));
    setUrl(made);
    return () => {
      URL.revokeObjectURL(made);
      setUrl(null);
    };
  }, [file, at]);
  if (!url) return <span aria-hidden="true" className="size-12 shrink-0 rounded-lg bg-tint" />;
  return <img src={url} alt="" className="size-12 shrink-0 rounded-lg object-cover" />;
}
