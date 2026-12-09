const storageKey = 'theater-watch-seats';

export function readWatchSeats() {
  try { return JSON.parse(sessionStorage.getItem(storageKey)) || {}; }
  catch { return {}; }
}

export function rememberWatchSeat(venue, seatId) {
  if (!seatId) return;
  const seats = readWatchSeats();
  seats[venue] = seatId;
  sessionStorage.setItem(storageKey, JSON.stringify(seats));
}