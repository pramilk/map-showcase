interface Props {
  /** The moon's centre from the sun's, and its radius, all in sun radii: right and up as you face the sun. */
  x: number;
  y: number;
  radius: number;
}

const SUN = 40;

/** How the sun looks at the height of the eclipse. */
export function SunDisc({ x, y, radius }: Props) {
  return (
    <svg
      viewBox="-90 -60 180 120"
      className="w-full rounded-xl bg-[#1b2440]"
      role="img"
      aria-label="The sun with the moon across it at the height of the eclipse"
    >
      <circle r={SUN} fill="#ffc21a" />
      <circle cx={x * SUN} cy={-y * SUN} r={radius * SUN} fill="#1b2440" stroke="#4a5270" />
    </svg>
  );
}
