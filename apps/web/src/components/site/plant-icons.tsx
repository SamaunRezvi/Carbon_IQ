/**
 * Small drawn plants for tables: a mangrove tree on its stilt roots for a measured tree, and a
 * two-leaf seedling for a sapling. Natural colours, so they read at a glance next to the tag.
 */

interface IconProps {
  readonly className?: string;
}

export function MangroveTreeIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      {/* Crown: overlapping leaf masses, darker underneath where they shade each other. */}
      <ellipse cx="12" cy="8.6" rx="8.4" ry="5.2" fill="#2f5d36" />
      <ellipse cx="8" cy="7.4" rx="4.6" ry="3.6" fill="#3f7a44" />
      <ellipse cx="15.6" cy="7" rx="4.4" ry="3.4" fill="#4a8a4c" />
      <ellipse cx="11.6" cy="4.8" rx="4" ry="3" fill="#5c9e55" />
      <ellipse cx="10.4" cy="4" rx="1.6" ry="0.9" fill="#7cb66a" />
      {/* Stem and the arching stilt roots that hold it above the mud. */}
      <path d="M11.2 12.4h1.6l.3 6.2h-2.2z" fill="#6b4f36" />
      <path
        d="M11.4 16.2c-1.4.4-3 1.6-3.9 4.3M12.6 16.2c1.4.4 3 1.6 3.9 4.3M11.6 17.4c-.5 1-.9 2-1 3.1M12.4 17.4c.5 1 .9 2 1 3.1"
        fill="none"
        stroke="#6b4f36"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path d="M4.5 21h15" stroke="#8a7458" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export function SeedlingIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path d="M12 21v-8.5" fill="none" stroke="#6b5a3a" strokeWidth="1.4" strokeLinecap="round" />
      {/* Two leaves, each with its midrib. */}
      <path d="M12 13c-1-4.4-4.6-6.4-8.6-5.6.6 4 4 6.6 8.6 5.6z" fill="#4a8a4c" />
      <path d="M12 13c-2.2-1.6-4.4-3-7-4.4" stroke="#2f5d36" strokeWidth=".7" fill="none" />
      <path d="M12 11.4c.8-4.4 4.2-6.8 8.4-6.4-.4 4.2-3.8 7-8.4 6.4z" fill="#5c9e55" />
      <path d="M12 11.4c2-1.8 4.2-3.6 6.8-5" stroke="#2f5d36" strokeWidth=".7" fill="none" />
      <path d="M8 21h8" stroke="#8a7458" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}
