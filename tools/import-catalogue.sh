#!/bin/sh
# Re-import every song in the catalogue from the artist's Ableton projects (paths are this machine's).
# Run from the repo root: sh tools/import-catalogue.sh   Docs: docs/guides/adding-a-song.md
T="$HOME/Documents/tunes"
imp() { node tools/import-song.mjs "$@" | grep -E "tempo|length|starts at|beat grid|built|hand-built|radio|wrote|!"; echo; }

# John B Keane: the drink / moderation cues come from the set, but moderation.mp3 has its kick and bass in different
# bars from the set (the first break is bars 69-82 in the mix, 77-84 in the set), so --fit-drums lets the mix decide
imp --als "$T/John_B_Keane Project/Acid_1.als" --audio "$T/moderation.mp3" --theme acid --id john-b-keane --name "John B Keane" --fit-drums \
  --cue drink=johnbkeandrink --cue moderation=johnbkeaninmoderation \
  --boost-sample "$T/moderation lushly.wav" --boost-start auto --boost-len 1.8

# Release edits (Dec 2026): oro_mo_bhadin_5 and mumbro_top_2 are bounces of the current sets from bar 1; Mingin is
# the old Yu Ming Lush bounce without its first 4 bars, so --set-bounce finds where it starts.
imp --als "$T/oro_mo_bhadin Project/oro_mo_bhadin.als" --audio "$T/oro_mo_bhadin Project/oro_mo_bhadin_5.mp3" --theme inferno --id oro-mo-bhadin --name "Oro Mo Bhadin" \
  --boost-sample "$T/oro_mo_bhadin Project/Samples/Processed/Reverse/05_chop_005_t021.20_132 [2026-05-29 211410] R.aif" --boost-start 1.6 --boost-len 1.8

imp --als "$T/Yu Ming Lush Project/Yu Ming Lush.als" --audio "$T/Mingin.mp3" --set-bounce "$T/Yu Ming Lush.mp3" --theme ice --id yu-ming-lush --name "Yu Ming Lush" \
  --boost-sample "$T/lush_wavetable.wav" --boost-start 0.4 --boost-len 1.6

# Well Below: ride_among_bushes.mp3 is the bounce of the set's arrangement ("well below remix.mp3" is an older one)
imp --als "$T/well below remix Project/well below remix.als" --audio "$T/ride_among_bushes.mp3" --theme toxic --id well-below-remix --name "Well Below Remix" \
  --boost-sample "$T/well_below the valley vocals.wav" --boost-start auto --boost-len 1.8

imp --als "$T/mumbro Project/mumbro_top.als" --audio "$T/mumbro_top_2.mp3" --theme mono --id mumbro-top --name "Mumbro Top" \
  --role "Bass 04=bass" --role "agusmumbrotop=vocal" --role "sliocht=vocal" --role "Agogo=perc" \
  --boost-sample "$T/banshee_selection.wav" --boost-start auto --boost-len 1.8

# Unfinished: the newest .als (11 Nov) has no bounce yet, so this uses the latest one (6 Nov). Re-bounce, then re-run.
imp --als "$T/303_play Project/drowsie_maggie.als" --audio "$T/oro_mo_bhadin Project/drowsey_maggie_structure_2.mp3" --theme acid --id drowsie-maggie --name "Drowsie Maggie" \
  --role "td-3=synth" --role "303 -recorded=bass" \
  --boost-sample "$T/303_play/recording-16-07-2026,-18-40-39_(Guitar)_htdemucs_6s.wav" --boost-start auto --boost-len 1.8

# The Rubberbandits rework: no Ableton set holds its arrangement, so it borrows John B Keane's events (same tempo) for texture.
imp --audio "$T/double drop edit.mp3" --events-from john-b-keane --bpm 130 --theme toxic --id double-dropping-yokes --name "Double Dropping Yokes (rework)"
