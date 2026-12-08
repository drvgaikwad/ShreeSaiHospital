import test from "node:test";
import assert from "node:assert/strict";
import {detectNameScript,normalizeGeographyName,normalizeNameForMatching} from "../lib/discovery/name-normalization";
test("normalizes English case and spacing",()=>assert.equal(normalizeNameForMatching(" VILAS   GAIKWAD "),"vilas gaikwad"));
test("normalizes Devanagari digits without transliteration",()=>{
 assert.equal(normalizeNameForMatching("गट नं. १२"),"गट नं 12");
 assert.notEqual(normalizeNameForMatching("शिवाजी"),normalizeNameForMatching("shivaji"));
});
test("detects script without inferring language",()=>{
 assert.equal(detectNameScript("शिवाजी"),"Devanagari");
 assert.equal(detectNameScript("Shivaji"),"Latin");
 assert.equal(detectNameScript("123"),"Other");
});
test("normalizes non-breaking spaces in place names",()=>assert.equal(normalizeGeographyName("पुणे  ग्रामीण"),"पुणे ग्रामीण"));
