import React from "react";
import Svg, { Path } from "react-native-svg";

const paths = {
  calendar: ["M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z", "M16 2v4M8 2v4M3 10h18"],
  users: ["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"],
  settings: ["M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z","M19 13.5v-3l-2.1-.7a6 6 0 0 0-.6-1l.5-2.2-2.6-1.5-1.6 1.5a7 7 0 0 0-1.2 0L9.8 5.1 7.2 6.6l.5 2.2a6 6 0 0 0-.6 1L5 10.5v3l2.1.7a6 6 0 0 0 .6 1l-.5 2.2 2.6 1.5 1.6-1.5a7 7 0 0 0 1.2 0l1.6 1.5 2.6-1.5-.5-2.2a6 6 0 0 0 .6-1L19 13.5Z"],
  search: ["M10.5 3.5a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4.5 4.5"],
  close: ["M6 6l12 12M18 6 6 18"],
  refresh: ["M20 7v5h-5M4 17v-5h5","M6 8a7 7 0 0 1 12-2l2 6M4 12l2 6a7 7 0 0 0 12-2"],
  chevron: ["m9 6 6 6-6 6"],
  down: ["m6 9 6 6 6-6"],
  check: ["m5 12 4 4L19 6"],
  star: ["m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z"],
  tv: ["M5 7h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM8 3l4 4 4-4"],
  share: ["M12 16V3m-5 5 5-5 5 5M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8"],
  bell: ["M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9M10 21h4"],
  circle: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z"],
  activity: ["M3 12h4l3-8 4 16 3-8h4"],
  watch: ["M9 2h6l1 4M9 22h6l1-4","M7 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z","M12 9v3l2 1"],
  trophy: ["M8 3h8v6a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4M16 5h4v2a4 4 0 0 1-4 4M12 13v5M8 21h8M9 18h6v3"],
  filter: ["M4 6h16M7 12h10M10 18h4"],
} as const;

export type IconName = keyof typeof paths;
export function Icon({ name, color }: {name: IconName; color: string}) {
  return <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" accessible={false}>
    {paths[name].map((d,i) => <Path key={i} d={d} stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"/>)}
  </Svg>;
}
