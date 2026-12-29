// Used by both the server renderers and the browser scripts.
export const regions=['Head','Neck','Shoulders','Upper back','Lower back','Arms','Elbows','Wrists','Hands','Hips','Knees','Ankles','Feet']
// Goals the finder offers when no body area is chosen.
export const common=['Back discomfort','Joint discomfort','Mobility limitations','Muscle fatigue','Balance and stability','Limited hand mobility','Physical rehabilitation','Sleep tracking','Health monitoring','Activity tracking','Hearing accessibility','General wellness']
export const icon=name=>'<svg class="icon" aria-hidden="true"><use href="/icons.svg#'+name+'"/></svg>'
export const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
