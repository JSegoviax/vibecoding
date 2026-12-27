// The empty page the game draws itself into. It is plain HTML so the build can write it into the
// finished page: the name and buttons are there before any script has loaded.
const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;

export const PAGE = `<div id="app">
<header><a class="home" href="/" aria-label="Boredknightly home"><img src="/bored-knight.svg" alt="" width="34" height="32"></a><div><h1>Dicemarch</h1><button class="which" id="which" data-do="choose" aria-haspopup="dialog"><span id="sub">A new island every day</span>${icon('m6 9.5 6 6 6-6')}</button></div>
<button class="run" id="run" data-view="badges" aria-label="Your streak and badges"></button>
<nav aria-label="Dicemarch pages"><button data-view="play" id="back" aria-label="Back to the map" hidden>${icon('M12 2.5 20.5 7.2v9.6L12 21.5l-8.5-4.7V7.2Z')}</button><button data-view="table" aria-label="Score table">${icon('M3 21v-8h6v8M9 21V4h6v17M15 21v-6h6v6ZM3 21h18')}</button><button data-view="rules" aria-label="How to play">${icon('M8 9a4 4 0 1 1 6 3.5c-1.5.9-2 1.5-2 3M12 19.5v.1')}</button></nav></header>
<div class="stage">
<section class="play" id="play" aria-label="The game"><div class="sides" id="sides"></div><div class="board" id="board"><p class="wait">Drawing today’s island…</p></div>
<div class="panel"><div class="dice" id="dice"></div><p class="say" id="say" aria-live="polite"></p><div class="row" id="acts"></div></div></section>
<section class="page" id="page" hidden></section>
</div>
</div>
<dialog id="how" aria-label="How to play"></dialog><dialog id="end" aria-labelledby="endh"></dialog><dialog id="choose" aria-label="Choose a game"></dialog><dialog id="log" aria-label="Your rivals’ battles"></dialog>`;
