export function describeSeat(s) {
 const m=s.blender_matrix, level=Number(s.id.match(/Level_(\d+)/)?.[1]||0);
 const side=m[0][3]<0?'左':'右';
 const match=s.id.match(/Seat_(\d+)_(\d+)$/), box=s.id.match(/BoxSeat_(\d+)$/);
 const label=s.label || `${level} 层楼座${side}${box?'包厢':'区'} · ${box?Number(box[1])+1:Number(match?.[1])+1} ${box?'座':'组'}${box?'':` · ${Number(match?.[2])+1} 座`}`;
 return {...s,label,level,x:m[0][3],z:-m[1][3]};
}
