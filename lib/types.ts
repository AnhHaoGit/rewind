export type Category = {
  id: string;
  name: string;
  color: string;
  /** Weekly goal in minutes. */
  goal?: number;
};

export type TimeEvent = {
  id: string;
  title: string;
  /** Wall-clock times, see lib/time.ts. */
  start: number;
  end: number;
  categoryId: string;
  source: "manual" | "timer";
};

export type Timer = { title: string; categoryId: string; start: number };

export type Profile = {
  name: string;
  email: string;
  image: string;
  categories: Category[];
  /** Minutes of sleep wanted per night. */
  sleepTarget: number;
  timer: Timer | null;
  aiEnabled: boolean;
};
