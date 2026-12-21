// Display samples only. Each caller supplies its own active window.
// Arena samples one event. Raids project every crossed action in a span.
export const ARENA_SAMPLE_MS=500;
export function arenaDisplayIndex(elapsed,windowMs,count){
 return Math.min(count-1,Math.floor(Math.max(0,elapsed)/windowMs*count));
}
