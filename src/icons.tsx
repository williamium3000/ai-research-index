const paths = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l5 5',
  heart: 'M12 20.500S3.500 15.400 3.500 9.300A4.800 4.800 0 0 1 12 6.400a4.800 4.800 0 0 1 8.500 2.900c0 6.100-8.500 11.200-8.500 11.200Z',
  star: 'm12 3.500 2.600 5.400 5.900.8-4.300 4.100 1.100 5.900L12 16.800l-5.300 2.900 1.100-5.900L3.500 9.700l5.900-.8L12 3.500Z',
  close: 'M6 6l12 12M18 6 6 18',
  play: 'M8 5.500v13l10.500-6.500L8 5.500Z',
  left: 'm15 5-7 7 7 7',
  right: 'm9 5 7 7-7 7',
  refresh: 'M20 11a8 8 0 1 0-2.300 6.300M20 5v6h-6',
  hide: 'M4 4l16 16M9.900 5.800A9.600 9.600 0 0 1 12 5.500c5.500 0 9 6.500 9 6.500a16 16 0 0 1-2.600 3.300M6.200 7.700A15.600 15.600 0 0 0 3 12s3.500 6.500 9 6.500a9 9 0 0 0 3.800-.8',
  share: 'M12 15V4M8 7.500 12 4l4 3.500M5 13v6h14v-6',
  home: 'M4 11 12 4l8 7v9h-5.500v-5.500h-5V20H4v-9Z',
  tune: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
  code: 'm8 7-5 5 5 5M16 7l5 5-5 5',
} as const;

export function Icon({ name, fill }: { name: keyof typeof paths; fill?: boolean }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
