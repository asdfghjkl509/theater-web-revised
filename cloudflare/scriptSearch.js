import pages from './scriptPages.json' with { type:'json' };

const chapterEnds = [5,12,18,22,31,35,40,43];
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
export function retrieve(question, segment, chapters) {
  const terms = pairs(question);

  const matches = [];
  for (const passage of passages) {
    const {page,text} = passage;
    const current = text.split('\n')[0].includes(segment);
    if (page>chapterEnds[chapters-1]) continue;
    let score = current ? 6 : 0;
    for (const term of terms) {
      if (passage.terms.has(term)) score += Math.log(1+passages.length/frequency.get(term));
    }

    if (score>0) matches.push({page,text,score});
  }
  return matches.sort((a,b)=>b.score-a.score).slice(0,4).map(({page,text})=>({page,text}));
}
