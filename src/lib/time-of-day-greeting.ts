export type TimeOfDayGreeting = 'Good Morning' | 'Good Afternoon' | 'Good Evening' | 'Good Night';

export function getTimeOfDayGreeting(date: Date = new Date()): TimeOfDayGreeting {
  const hour = Number(new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    hourCycle: 'h23',
  }).format(date));

  if (hour >= 5 && hour < 12) return 'Good Morning';
  if (hour >= 12 && hour < 17) return 'Good Afternoon';
  if (hour >= 17 && hour < 21) return 'Good Evening';
  return 'Good Night';
}
