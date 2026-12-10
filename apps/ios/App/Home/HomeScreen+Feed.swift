import Core
import SwiftUI

/// The feed itself: the Spotlight, the personal rows under it and the
/// editorial sections, in the web's order and gaps.
extension HomeScreen {
    func page(_ home: Home, placeholder: Bool = false) -> some View {
        let viewer = model.homeViewer
        let signedIn = model.phase == .signedIn
        let realMe = signedIn ? viewer.resolvedHomeMe(model: model) : nil
        // While signed in and `/home/me` hasn't landed yet, reserve the exact
        // personal slot heights from the persisted pre-paint hint so Top Picks
        // and the feed below never shift when personal rows arrive.
        let personalLoading = signedIn && realMe == nil && !viewer.loadedOnce
        let me: HomeMe? = realMe ?? (personalLoading ? HomeMe.placeholder(for: viewer.slotHint) : nil)
        let visibleSections = home.drawnSections(for: realMe)
        let spotlightSlides = visibleSections.first { $0.kind == .spotlight }?.items ?? []
        let topPersonalPresent = hasTopPersonal(signedIn: signedIn, me: me)
        let becauseAnchor = visibleSections.firstIndex { $0.kind == .pickOne }
            ?? visibleSections.firstIndex { $0.kind == .topPicks }
            ?? 0

        return ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(visibleSections.enumerated()), id: \.element.kind) { index, section in
                    // One view per row: a row is several blocks (the Spotlight
                    // and the personal rows under it), and a modifier that
                    // needs one view (the pulse's scroll visibility) would
                    // otherwise stack them on top of one another.
                    VStack(alignment: .leading, spacing: 0) {
                        sectionRow(
                            section: section,
                            index: index,
                            sections: visibleSections,
                            becauseAnchor: becauseAnchor,
                            signedIn: signedIn,
                            me: me,
                            personalLoading: personalLoading,
                            placeholder: placeholder,
                            topPersonalPresent: topPersonalPresent
                        )
                    }
                    .ghostPulse(placeholder)
                }
                if signedIn,
                   !visibleSections.contains(where: { $0.kind == .toy }),
                   let ifYouLiked = me?.ifYouLiked {
                    IfYouLikedCard(data: ifYouLiked)
                        .placeholderState(personalLoading && !placeholder)
                        .ghostPulse(placeholder)
                        .padding(.top, pose.sectionGap)
                        .zIndex(1)
                }
                if signedIn, let moreGenre = me?.moreGenre {
                    MoreGenreSection(data: moreGenre)
                        .placeholderState(personalLoading && !placeholder)
                        .ghostPulse(placeholder)
                        .padding(.top, pose.sectionGap)
                        .zIndex(1)
                }
            }
            .padding(.bottom, pose.sectionGap)
        }
        // The Spotlight's art runs to the top edge under the status bar and
        // under the Duo's right vertical bar; `TopEdgeClip` clips ONLY `y >= 0`
        // so scrolled-off cards never peek above the top during zoom scale-down
        // without cutting off the trailing bleed under the vertical bar.
        .ignoresSafeArea(.container, edges: .top)
        .ignoresSafeArea(.keyboard)
        .clipShape(TopEdgeClip(topInset: insets.top > 0 ? insets.top : 120))
        .scrollIndicators(.hidden)
        .scrollDisabled(overlays.inPageTarget != nil)
        .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: {
            insets = $0
        }
        .onGeometryChange(for: CGFloat.self) { $0.size.height + $0.safeAreaInsets.top + $0.safeAreaInsets.bottom } action: {
            screenHeight = $0
        }
        .environment(\.spotlightScreenHeight, hostScreenHeight > 0 ? hostScreenHeight : screenHeight)
        .background(SpotlightGroundFill(slides: spotlightSlides, ground: spotlightGround))
    }

    private func hasTopPersonal(signedIn: Bool, me: HomeMe?) -> Bool {
        guard signedIn else { return false }
        return me?.getStarted != nil || me?.continueWatching != nil || standaloneSyncNote(me)
            || !(me?.thisWeek.isEmpty ?? true)
    }

    /// Nothing in progress but a sync note: the note alone in the slot, open
    /// wide only (the web's `STANDALONE_SYNC_FRAME`, from `md`).
    private func standaloneSyncNote(_ me: HomeMe?) -> Bool {
        kitWide && me?.getStarted == nil && me?.continueWatching == nil && me?.syncNote != nil
    }

    @ViewBuilder
    private func sectionRow(
        section: Home.Section,
        index: Int,
        sections: [Home.Section],
        becauseAnchor: Int,
        signedIn: Bool,
        me: HomeMe?,
        personalLoading: Bool,
        placeholder: Bool,
        topPersonalPresent: Bool
    ) -> some View {
        if section.kind == .spotlight {
            spotlightBlock(
                section: section,
                signedIn: signedIn,
                me: me,
                personalLoading: personalLoading,
                placeholder: placeholder
            )
        } else if section.kind == .toy, signedIn, let ifYouLiked = me?.ifYouLiked {
            IfYouLikedCard(data: ifYouLiked)
                .placeholderState(personalLoading && !placeholder)
                .padding(.top, gap(before: index, in: sections, hasTopPersonal: topPersonalPresent))
                .zIndex(1)
        } else {
            HomeSectionView(section: section) {
                Task { await load() }
            }
            .recordsSnapshotFrame(section.kind.rawValue)
            .padding(.top, gap(before: index, in: sections, hasTopPersonal: topPersonalPresent))
            .zIndex(1)
        }

        // Web `HOME_SLOTS` order: Because you watched sits right after Pick one
        // (falling back to Top picks or Spotlight if Pick one is absent), and
        // More {genre} sits at the very end after Toy/If you liked.
        if signedIn, index == becauseAnchor, let because = me?.becauseYouWatched {
            BecauseYouWatchedSection(data: because)
                .placeholderState(personalLoading && !placeholder)
                .padding(.top, pose.sectionGap)
                .zIndex(1)
        }
    }

    @ViewBuilder
    private func spotlightBlock(
        section: Home.Section,
        signedIn: Bool,
        me: HomeMe?,
        personalLoading: Bool,
        placeholder: Bool
    ) -> some View {
        if section.failed || section.items.isEmpty {
            SectionFailedSlot(title: section.title, height: pose == .closed ? 470 : 520) {
                Task { await load() }
            }
            .padding(.top, Spacing.s64 + Spacing.s24)
        } else {
            SpotlightCarousel(
                items: section.items,
                ground: spotlightGround,
                insets: insets
            )
            .recordsSnapshotFrame(section.kind.rawValue)
        }

        // Slot directly below Spotlight (signed in only; signed out starts
        // directly with Top picks, matching web `Personal.tsx`).
        if signedIn {
            let hasTopHeroCard = me?.getStarted != nil || me?.continueWatching != nil || standaloneSyncNote(me)
            if model.homeViewer.personalFailed && me == nil && !personalLoading {
                // 120 holds the slot; a stacked card (164 with its room) grows it.
                SectionFailedSlot(title: "Personal rows", height: 120) {
                    Task { await model.homeViewer.load(model: model) }
                }
                .padding(.top, pose.spotlightToSection)
                .zIndex(1)
            }
            if let me, hasTopHeroCard {
                if personalLoading && !placeholder, let continueWatching = me.continueWatching {
                    ContinueWatchingGhost(data: continueWatching, syncNote: me.syncNote != nil)
                        .padding(.top, pose.spotlightToSection)
                        .zIndex(1)
                } else if personalLoading && !placeholder, me.getStarted == nil {
                    // The note alone, still to come (`SyncNoteStandaloneGhost`).
                    ContinueSyncNoteSlot { ContinueSyncNoteGhost() }
                        .ghostPulse()
                        .padding(.top, pose.spotlightToSection)
                        .zIndex(1)
                } else {
                    ContinueWatchingSection(
                        getStarted: me.getStarted,
                        continueWatching: me.continueWatching,
                        syncNote: me.syncNote,
                        onOpenLibrary: onOpenLibrary,
                        onOpenSyncNote: { openSyncNote($0) },
                        onOpenRemote: { item, anchor in
                            openContinueRemote(item, anchor: anchor)
                        },
                        onOpenRemoteFromMenu: { item in
                            openContinueRemote(item, anchor: .zero)
                        },
                        onOpenHistory: { openContinueHistory($0) }
                    )
                    .placeholderState(personalLoading && !placeholder)
                    .padding(.top, pose.spotlightToSection)
                    .zIndex(1)
                }
            }
            if let me, !me.thisWeek.isEmpty {
                if personalLoading && !placeholder {
                    ThisWeekGhost(count: me.thisWeek.count)
                        .padding(.top, hasTopHeroCard ? pose.sectionGap : pose.spotlightToSection)
                        .zIndex(1)
                } else {
                    ThisWeekSection(
                        items: me.thisWeek,
                        onOpenCalendar: { onOpenLibrary(.calendar) }
                    )
                    .placeholderState(personalLoading && !placeholder)
                    .padding(.top, hasTopHeroCard ? pose.sectionGap : pose.spotlightToSection)
                    .zIndex(1)
                }
            }
        }
    }

    /// Under the Spotlight the web's gap to the first header (28 on a
    /// phone, 40 open wide: `spotlightToSection`), the section gap otherwise.
    private func gap(before index: Int, in sections: [Home.Section], hasTopPersonal: Bool) -> CGFloat {
        let afterSpotlight = index > 0 && sections[index - 1].kind == .spotlight
        return (afterSpotlight && !hasTopPersonal) ? pose.spotlightToSection : pose.sectionGap
    }
}
