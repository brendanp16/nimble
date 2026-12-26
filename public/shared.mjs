// Used by both the server renderers and the browser scripts.
export const regions=['Head','Neck','Shoulders','Upper back','Lower back','Arms','Elbows','Wrists','Hands','Hips','Knees','Ankles','Feet']
export const icon=name=>'<svg class="icon" aria-hidden="true"><use href="/icons.svg#'+name+'"/></svg>'
export const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
