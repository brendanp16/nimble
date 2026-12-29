// Runs on every request before any matching or interpretation.
// When in doubt this should alert: a false alarm costs less than a miss.
export const emergency={alert:'This could be urgent. Call 911 in the US or your local emergency number now. In a suicidal crisis in the US, call or text 988. Do not wait for a product recommendation.'}
const urgent=/\bchest\b(?! of drawers)|\bbreath(e|ing)?\b|short of breath|can.?t breathe|faint|passed out|unconscious|\bstroke\b(?! recovery| rehab)|heart attack|sudden|slurr|face droop|severe pain|bleeding|suicid|kill myself|overdose|seizure|can.t move|cannot move|emergency|one.sided weakness|end my life|choking|can(.?t| ?not) feel|anaphyla|loss of vision|want to die|better off dead|(harm|hurting|cutting) myself|self harm|\b(face|(one|left|right) side)\b.{0,30}\b(numb|weak|droop)/

// Everyday phrases that contain an urgent word. Each is removed on its own,
// so any other urgent word in the same sentence still raises the alert.
const tracking=/\b(track|monitor|measure|record|log)(s|ing)? (my |his |her |their |the )?breathing\b/g
const pastStroke=/\bstroke survivor\b|\bsince (my|his|her|their|the|a) stroke\b|\bstroke (last year|(\w+ ){1,3}years? ago)/g
const recent=/\b(today|tonight|(right|just) now|just had|this morning|minutes?|hours?|yesterday|again|another)\b/
// Sudden pain in these joints is common. Elsewhere, or with any of these signs, it may not be.
const joint=/\b(knees?|ankles?|wrists?|elbows?|thumbs?|fingers?|heels?|foot|feet)\b/
const warning=/numb|weak|tingl|vision|\bsee\b|blind|head|confus|speech|speak|talk|face|dizz|worst|severe|collaps|\bf[ae]ll|paraly|balance|walk|cold|blue|swell|swollen|jaw|sweat|\barms?\b|shoulder|back|neck|hip|\blegs?\b/

export function isUrgent(input){
 let s=input.toLowerCase().replace(/[-\s]+/g,' ').replace(tracking,' ')
 if(!recent.test(s))s=s.replace(pastStroke,' ')
 if(joint.test(s)&&!warning.test(s))s=s.replace(/\bsudden(ly)?\b/g,' ')
 return urgent.test(s)
}
