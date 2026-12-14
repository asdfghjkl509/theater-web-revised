import pages from './scriptPages.json' with { type:'json' };

const chapterEnds = [5,12,18,22,31,35,40,43];
const speakerNames = new Map([
  ['快板（快板儿）',['快板','快板儿']],
  ['小四川',['小四川','四川']],
  ['常志胜',['常志胜','爷爷']],
]);
function pairs(text) {
  const clean = text.replace(/[^一-龥]/g,'');
  const terms = new Set();
  for (let i=1;i<clean.length;i++) terms.add(clean.slice(i-1,i+1));
  return terms;
}
const passages = pages.flatMap(({page,blocks}) => blocks.map(text=>({page,text,terms:pairs(text)})));
const frequency = new Map();
for (const passage of passages) {
  for (const term of passage.terms) frequency.set(term,(frequency.get(term) || 0)+1);
}

// Rank rare Chinese character pairs more highly than repeated character names.
export function retrieve(question, segment, chapters, speaker) {
  const terms = pairs(question);
  const names = speakerNames.get(speaker) || [speaker];

  const matches = [];
  for (const passage of passages) {
    const {page,text} = passage;
    const current = segment && text.split('\n')[0].includes(segment);
    if (page>chapterEnds[chapters-1]) continue;
    if (speaker && !text.split('\n').some(line=>names.some(name=>
      line.startsWith(name+'：') || line.startsWith(name+':') || line.startsWith('演唱者：'+name)))) continue;
    let score = current ? 6 : 0;
    for (const term of terms) {
      if (passage.terms.has(term)) score += Math.log(1+passages.length/frequency.get(term));
    }

    if (score>0 || speaker) matches.push({page,text,score});
  }
  matches.sort((a,b)=>b.score-a.score);
  if (speaker && matches[0]?.score===0) {
    // Use a short voice sample when the question has no matching dialogue.
    matches.sort((a,b)=>a.text.length-b.text.length);
    return matches.slice(0,1).map(({page,text})=>({page,text}));
  }
  return matches.slice(0,speaker ? 2 : 4).map(({page,text})=>({page,text}));
}
