"use strict";
const Cefr = {
  levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
  options(select, placeholder, value = "") {
    const translate = text => window.eaglesTranslate?.(text) || text;
    select.replaceChildren(new Option(translate(placeholder), ""));
    for (const level of this.levels) select.add(new Option(level, level));
    select.value = value;
  }
};
