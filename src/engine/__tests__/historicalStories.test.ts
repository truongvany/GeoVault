import { describe, expect, it, beforeEach } from 'vitest';
import { ARTIFACTS, ARTIFACTS_BY_ID } from '../../data/artifacts';
import { CHAPTER_ORDER } from '../../data/chapters';
import {
  ARTIFACT_STORIES,
  ARTIFACT_STORIES_BY_CHAPTER,
  ARTIFACT_STORIES_BY_ID,
  CHAPTER_CHRONICLES,
  CHAPTER_CHRONICLES_BY_ID,
  TIMELINE_STORIES_CHRONOLOGICAL,
  getArtifactStory,
  getChapterChronicle,
} from '../../data/historicalStories';
import {
  deserializeSave,
  serializeSave,
  setStorageAdapter,
  useGameStore,
  type StorageAdapter,
} from '../../store/useGameStore';

function createMemoryStorage(): StorageAdapter {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('M14 — Historical Chronicles & 24 3-Act Stories (Track A)', () => {
  beforeEach(() => {
    setStorageAdapter(createMemoryStorage());
    useGameStore.getState().resetProgress(1001);
  });

  it('provides rich prologues, epigraphs, themes, and milestones for all 3 Vietnamese chapters', () => {
    expect(CHAPTER_CHRONICLES).toHaveLength(3);
    for (const cid of CHAPTER_ORDER) {
      const ch = getChapterChronicle(cid);
      expect(ch).toBe(CHAPTER_CHRONICLES_BY_ID[cid]);
      expect(ch.eraTitleVi.length).toBeGreaterThan(8);
      expect(ch.prologueVi.length).toBeGreaterThan(120);
      expect(ch.epigraphVi.length).toBeGreaterThan(20);
      expect(ch.themesVi.length).toBeGreaterThanOrEqual(3);
      expect(ch.milestones.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('covers 100% of the 24 artifacts with complete 3-act narratives, provenance, annotations, and valid links', () => {
    expect(ARTIFACT_STORIES).toHaveLength(ARTIFACTS.length);
    expect(ARTIFACTS.length).toBe(24);

    for (const artifact of ARTIFACTS) {
      const story = getArtifactStory(artifact.id);
      expect(story, `Missing story for ${artifact.id}`).toBeDefined();
      expect(story!.chapterId).toBe(artifact.chapterId);
      expect(story!.chronicleTitleVi.length).toBeGreaterThan(10);
      expect(story!.locationVi.length).toBeGreaterThan(5);
      expect(story!.teaserVi.length).toBeGreaterThan(30);
      expect(story!.epigraphVi.length).toBeGreaterThan(15);
      expect(story!.acts).toHaveLength(3);
      expect(story!.storyKpReward).toBeGreaterThanOrEqual(10);

      for (let i = 0; i < 3; i++) {
        const act = story!.acts[i];
        expect(act.actNumber).toBe(i + 1);
        expect(act.headingVi.length).toBeGreaterThan(6);
        expect(act.sceneTimeVi.length).toBeGreaterThan(6);
        expect(act.bodyVi.length).toBeGreaterThan(120);
      }

      expect(story!.annotations.length).toBeGreaterThanOrEqual(2);
      expect(story!.relatedArtifactIds.length).toBeGreaterThanOrEqual(2);
      for (const relId of story!.relatedArtifactIds) {
        expect(relId).not.toBe(artifact.id);
        expect(ARTIFACTS_BY_ID[relId], `Broken link ${relId} in ${artifact.id}`).toBeDefined();
        expect(ARTIFACT_STORIES_BY_ID[relId]).toBeDefined();
      }
    }
  });

  it('sorts global timeline & per-chapter stories strictly chronologically by yearSort', () => {
    expect(TIMELINE_STORIES_CHRONOLOGICAL).toHaveLength(24);
    for (let i = 1; i < TIMELINE_STORIES_CHRONOLOGICAL.length; i++) {
      expect(TIMELINE_STORIES_CHRONOLOGICAL[i].yearSort).toBeGreaterThanOrEqual(
        TIMELINE_STORIES_CHRONOLOGICAL[i - 1].yearSort,
      );
    }
    expect(TIMELINE_STORIES_CHRONOLOGICAL[0].yearSort).toBeLessThan(0); // BCE Dong Son
    expect(TIMELINE_STORIES_CHRONOLOGICAL[23].yearSort).toBeGreaterThan(1800); // 1823 Imperial Seal

    for (const cid of CHAPTER_ORDER) {
      const list = ARTIFACT_STORIES_BY_CHAPTER[cid];
      expect(list).toHaveLength(8);
      for (let i = 1; i < list.length; i++) {
        expect(list[i].yearSort).toBeGreaterThanOrEqual(list[i - 1].yearSort);
      }
    }
  });

  it('awards one-time +KP via claimStoryReadReward only for owned artifacts and persists readStoryIds', () => {
    const store = useGameStore.getState();
    const targetId = 'ds_ngoc_lu_drum';
    const expectedKp = getArtifactStory(targetId)!.storyKpReward;

    // Cannot claim if artifact is not owned yet
    const blocked = store.claimStoryReadReward(targetId);
    expect(blocked.awarded).toBe(false);
    expect(blocked.kpGained).toBe(0);

    // Discover the artifact in museum
    useGameStore.setState({
      museum: {
        [targetId]: {
          artifactId: targetId,
          bestGrade: 'S',
          discoveredCount: 1,
          firstFoundAt: Date.now(),
        },
      },
    });

    const kpBefore = useGameStore.getState().kp;
    const first = useGameStore.getState().claimStoryReadReward(targetId);
    expect(first.awarded).toBe(true);
    expect(first.kpGained).toBe(expectedKp);
    expect(useGameStore.getState().kp).toBe(kpBefore + expectedKp);
    expect(useGameStore.getState().readStoryIds).toContain(targetId);

    // Second claim is idempotent (0 KP)
    const second = useGameStore.getState().claimStoryReadReward(targetId);
    expect(second.awarded).toBe(false);
    expect(second.kpGained).toBe(0);

    // Round-trip save persistence
    const raw = serializeSave(
      {
        rf: useGameStore.getState().rf,
        kp: useGameStore.getState().kp,
        unlockedChapters: useGameStore.getState().unlockedChapters,
        currentChapter: useGameStore.getState().currentChapter,
        currentSiteSeed: useGameStore.getState().currentSiteSeed,
        equipment: useGameStore.getState().equipment,
        consumables: useGameStore.getState().consumables,
        chestBag: useGameStore.getState().chestBag,
        museum: useGameStore.getState().museum,
        hintedChestId: null,
      },
      useGameStore.getState().answeredQuizIds,
      Date.now(),
      useGameStore.getState().readStoryIds,
    );
    const loaded = deserializeSave(raw);
    expect(loaded).not.toBeNull();
    expect(loaded!.readStoryIds).toEqual([targetId]);

    // Backward compatibility with legacy saves missing readStoryIds
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    delete parsed.readStoryIds;
    const legacyLoaded = deserializeSave(JSON.stringify(parsed));
    expect(legacyLoaded).not.toBeNull();
    expect(legacyLoaded!.readStoryIds).toEqual([]);
  });
});
