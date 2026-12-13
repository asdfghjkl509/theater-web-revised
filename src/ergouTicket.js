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

export function makeLetter(record) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const lines = [];
  ctx.font = '32px serif';
  let line = '';
  for (const char of record.letter) {
    if (char === '\n' || ctx.measureText(line+char).width > 880) {
      lines.push(line);
      line = '';
    }
    if (char !== '\n') line += char;
  }
  lines.push(line);
  canvas.width = 1040;
  canvas.height = Math.max(620,300+lines.length*54);
  ctx.fillStyle = '#f5deb5';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.strokeStyle = ctx.fillStyle = '#852a17';
  ctx.strokeRect(28,28,984,canvas.height-56);
  ctx.font = '46px serif';
  ctx.fillText('一封跨越时空的家书',80,110);
  ctx.font = '32px serif';
  ctx.fillStyle = '#432317';
  lines.forEach((text,i)=>ctx.fillText(text,80,200+i*54));
  ctx.font = '24px serif';
  ctx.fillText('山河有声   ·   寻找李二狗     '+record.serial,80,canvas.height-70);
  return canvas.toDataURL();
}
