const art = new Image();
art.src = '/assets/ergou/tickets.png';

// Coordinates are in the original 1536 × 1024 double ticket artwork.
export async function makeTicket(record, vertical) {
  await art.decode();
  const canvas = document.createElement('canvas');
  const [x,y,width,height] = vertical ? [23,10,480,994] : [507,249,1004,503];
  canvas.width = width*2;
  canvas.height = height*2;
  const ctx = canvas.getContext('2d');
  ctx.scale(2,2);
  ctx.translate(-x,-y);
  ctx.drawImage(art,x,y,width,height,x,y,width,height);
  ctx.fillStyle = vertical ? '#ffe4ae' : '#46190e';
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim();
  ctx.font = 'bold 19px '+family;
  const seat = record.seat.replaceAll(/[ ·]/g,'').replace('主层','');
  if (vertical) {
    ctx.fillText(record.date,255,791,182);
    ctx.fillText(seat,255,830,182);
    ctx.fillText(record.serial,255,869,182);
  } else {
    ctx.font = 'bold 15px '+family;
    const [day, time] = record.date.split(' ');
    ctx.fillText(day,1382,466,80);
    ctx.fillText(time,1382,484,80);
    ctx.fillText(seat,1382,527,80);
    ctx.fillText(record.serial,1382,577,80);
  }
  return canvas.toDataURL();
}
