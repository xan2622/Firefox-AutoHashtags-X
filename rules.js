/* global TwitterText */
globalThis.HashtagRules = (() => {
  function parseTags(value) {
    const tags = new Map();
    const invalid = [];

    for (const token of value.normalize().split(/[\s,;]+/u).filter(Boolean)) {
      const tag = "#" + token.replace(/^[#＃]/u, "");
      const [entity] = TwitterText.extractHashtagsWithIndices(tag);
      if (entity?.indices[0] !== 0 || entity.indices[1] !== tag.length) {
        invalid.push(token);
        continue;
      }
      const key = tag.toLowerCase();
      if (!tags.has(key))
        tags.set(key, tag);
    }

    return { tags: [...tags.values()], invalid };
  }

  function readTags(value) {
    const rawTags = Array.isArray(value?.tags) ? value.tags.filter(tag => typeof tag === "string") : [];
    return parseTags(rawTags.join(" ")).tags;
  }

  function missingTags(draft, tags) {
    const present = new Set(
      TwitterText.extractHashtagsWithIndices(draft.normalize()).map(({ hashtag }) => "#" + hashtag.toLowerCase())
    );
    return tags.filter(tag => !present.has(tag.toLowerCase()));
  }

  return { parseTags, readTags, missingTags };
})();
