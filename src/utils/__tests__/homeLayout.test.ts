import{describe,it,expect}from"vitest";
import{normalizeHomeLayout,moveHomeSection,toggleHomeSection,HOME_SECTIONS}from"../homeLayout";
describe("homeLayout",()=>{
 it("normalizza e aggiunge sezioni mancanti",()=>{const l=normalizeHomeLayout({order:["costs","x"],hidden:["fuel","fuel"]});expect(l.order[0]).toBe("costs");expect(l.order).toHaveLength(6);expect(l.hidden).toEqual(["fuel"])});
 it("riordina su e giù",()=>{const l=normalizeHomeLayout(null);expect(moveHomeSection(l,"reminders",-1).order[0]).toBe("reminders");expect(moveHomeSection(l,"charts",-1)).toEqual(l)});
 it("almeno una sezione visibile",()=>{let l=normalizeHomeLayout(null);for(const id of HOME_SECTIONS)l=toggleHomeSection(l,id);expect(l.hidden).toHaveLength(5)});
});
