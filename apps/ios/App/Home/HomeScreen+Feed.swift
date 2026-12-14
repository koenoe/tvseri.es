import Core
import SwiftUI

/// The feed itself: the Spotlight, the personal rows under it and the
/// editorial sections, in the web's order and gaps.
extension HomeScreen {
    /// The page for `home` as it stands today (`HomeDayMemo`).
    func page(_ home: Home, placeholder: Bool = false) -> some View {
        let viewer = model.homeViewer
        let signedIn = model.phase == .signedIn
        let realMe = signedIn ? viewer.resolvedHomeMe(model: model) : nil
        // While signed in and `/home/me` hasn't landed yet, reserve the exact
        // personal slot heights from the persisted pre-paint hint so Top Picks
        // and the feed below never shift when personal rows arrive.
        let personalLoading = signedIn && realMe == nil && !viewer.loadedOnce
        let me: HomeMe? = realMe ?? (personalLoading ? HomeMe.placeholder(for: viewer.slotHint) : nil)
        let visibleSections = home.drawnSections(for: realMe, signedIn: signedIn)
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
        // The top and the sides only, all the page uses: the bottom moves
        // with the keyboard, and kept here it re-ran the whole page, every
        // Spotlight slide included, at each Search open and close (12 Dec,
        // `SearchOpenTests`).
        .onGeometryChange(for: EdgeInsets.self) {
            EdgeInsets(top: $0.safeAreaInsets.top, leading: $0.safeAreaInsets.leading, bottom: 0, trailing: $0.safeAreaInsets.trailing)
        } action: {
            insets = $0
        }
        .onGeometryChange(for: CGFloat.self) { $0.size.height + $0.safeAreaInsets.top + $0.safeAreaInsets.bottom } action: {
            screenHeight = $0
        }
        .environment(\.spotlightScreenHeight, hostScreenHeight > 0 ? hostScreenHeight : screenHeight)
        .environment(
            \.pageGroundSource,
            PageGroundSource(owner: spotlightGround, signature: spotlightSlides.map(\.color).hashValue) { [spotlightGround, spotlightSlides] in
                spotlightGround.color(for: spotlightSlides)
            }
        )
        .background(SpotlightGroundFill(slides: spotlightSlides, ground: spotlightGround))
    }

    private func hasTopPersonal(signedIn: Bool, me: HomeMe?) -> Bool {
        guard signedIn else { return false }
        return me?.setup != nil || me?.continueWatching != nil || standaloneSyncNote(me)
            || !(me?.thisWeek.isEmpty ?? true)
            || me?.continueWatchingFailed == true || me?.thisWeekFailed == true
            // The whole read failed: its rows' failed cards (`page`).
            || (me == nil && model.homeViewer.personalFailed)
    }

    /// Nothing in progress but a sync note: the note alone in the slot, open
    /// wide only (the web's `STANDALONE_SYNC_FRAME`, from `md`).
    private func standaloneSyncNote(_ me: HomeMe?) -> Bool {
        kitWide && me?.continueWatching == nil && me?.syncNote != nil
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
                await load()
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
        // No slides (the web draws none): the member's rows start under
        // the status bar where the Spotlight would have been.
        let personalTop = section.items.isEmpty && !section.failed ? Self.pageTop : pose.spotlightToSection
        if section.failed {
            SectionFailedSlot(title: section.title, height: pose == .closed ? 470 : 520) {
                await load()
            }
            .padding(.top, Self.pageTop)
        } else if !section.items.isEmpty {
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
            // The whole `/home/me` read failed: each of its rows fails in its
            // own slot, as the web's do when the profile read fails (every
            // personal row's read waits on it: "Continue watching didn’t load.").
            let wholeFailed = model.homeViewer.personalFailed && me == nil && !personalLoading
            let continueFailed = (me?.continueWatchingFailed == true && !personalLoading) || wholeFailed
            let weekFailed = (me?.thisWeekFailed == true && !personalLoading) || wholeFailed
            let setup = me?.setup
            let hasTopHeroCard = setup != nil || me?.continueWatching != nil || continueFailed
                || standaloneSyncNote(me)
            // Finish setting up above the slot while any part is open (the
            // web's `SetupRow` in `ContinueWatchingSlot`).
            if let setup {
                FinishSettingUpRow(setup: setup)
                    .placeholderState(personalLoading && !placeholder)
                    .padding(.horizontal, Spacing.page)
                    .padding(.top, personalTop)
                    .zIndex(1)
            }
            let continueTop = setup != nil ? pose.sectionGap : personalTop
            if continueFailed {
                // The web's failed row in Continue watching's own space:
                // the ghost of the rows the device last saw, the card over it.
                failedRow(title: "Continue watching") {
                    if let continueWatching = HomeMe.placeholder(for: model.homeViewer.slotHint).continueWatching {
                        ContinueWatchingGhost(data: continueWatching)
                    } else {
                        Color.clear.frame(height: 164)
                    }
                }
                .padding(.top, continueTop)
                .zIndex(1)
            } else if let me, hasTopHeroCard {
                if personalLoading && !placeholder, let continueWatching = me.continueWatching {
                    ContinueWatchingGhost(data: continueWatching, syncNote: me.syncNote != nil)
                        .padding(.top, continueTop)
                        .zIndex(1)
                } else if personalLoading && !placeholder, me.continueWatching == nil, me.syncNote != nil {
                    // The note alone, still to come (`SyncNoteStandaloneGhost`).
                    ContinueSyncNoteSlot { ContinueSyncNoteGhost() }
                        .ghostPulse()
                        .padding(.top, continueTop)
                        .zIndex(1)
                } else if me.continueWatching == nil, let setup {
                    // Nothing in progress while setup is open: the section's
                    // own head (with sync note open wide) and the calm empty
                    // state (the web's `ContinueEmpty`).
                    VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : 22) {
                        ContinueWatchingHeader {
                            if standaloneSyncNote(me), let syncNote = me.syncNote {
                                ContinueSyncNote(note: syncNote) { openSyncNote(syncNote.destination) }
                            }
                        } link: {
                            EmptyView()
                        }
                        SetupEmptyCard(empty: setup.empty.continueWatching, glyph: .play16)
                    }
                    .padding(.horizontal, Spacing.page)
                    .placeholderState(personalLoading && !placeholder)
                    .recordsSnapshotFrame("continue-empty")
                    .padding(.top, continueTop)
                    .zIndex(1)
                } else {
                    ContinueWatchingSection(
                        continueWatching: me.continueWatching,
                        syncNote: me.syncNote,
                        onOpenLibrary: onOpenLibrary,
                        onOpenSyncNote: { openSyncNote($0) },
                        onOpenRemote: { item, anchor in
                            openRemote(SeriesMenuTile(item), anchor: anchor)
                        }
                    )
                    .placeholderState(personalLoading && !placeholder)
                    .recordsSnapshotFrame("continue-watching")
                    .padding(.top, continueTop)
                    .zIndex(1)
                }
            }
            if weekFailed {
                failedRow(title: "This week for you") {
                    ThisWeekGhost(count: max(model.homeViewer.slotHint.thisWeekCount, 1))
                }
                .padding(.top, hasTopHeroCard ? pose.sectionGap : personalTop)
                .zIndex(1)
            } else if let me, !me.thisWeek.isEmpty {
                if personalLoading && !placeholder {
                    ThisWeekGhost(count: me.thisWeek.count)
                        .padding(.top, hasTopHeroCard ? pose.sectionGap : personalTop)
                        .zIndex(1)
                } else {
                    ThisWeekSection(
                        items: me.thisWeek,
                        onOpenCalendar: { onOpenLibrary(.calendar) }
                    )
                    .placeholderState(personalLoading && !placeholder)
                    .padding(.top, hasTopHeroCard ? pose.sectionGap : personalTop)
                    .zIndex(1)
                }
            } else if let me, let setup = me.setup {
                // Nothing coming up while setup is open: the section's own
                // head and the calm empty state (the web's `ThisWeekEmpty`).
                VStack(alignment: .leading, spacing: Spacing.headGap) {
                    SectionHeader(
                        verbatim: "This week for you",
                        subtitle: "From the series you follow",
                        subtitleGlyph: .calendar13,
                        style: .row
                    )
                    SetupEmptyCard(empty: setup.empty.thisWeek, glyph: .calendar18)
                }
                .padding(.horizontal, Spacing.page)
                .placeholderState(personalLoading && !placeholder)
                .padding(.top, hasTopHeroCard ? pose.sectionGap : personalTop)
                .recordsSnapshotFrame("this-week-empty")
                .zIndex(1)
            }
        }
    }

    /// A personal row whose read failed: its ghost holds the space (hidden),
    /// the failed card over it with Try again.
    private func failedRow(title: String, @ViewBuilder ghost: () -> some View) -> some View {
        ghost()
            .hidden()
            .overlay {
                SectionFailedSlot(title: title, fills: true) {
                    await model.homeViewer.load(model: model, force: true)
                }
            }
            .accessibilityElement(children: .contain)
    }

    /// Under the Spotlight the web's gap to the first header (28 on a
    /// phone, 40 open wide: `spotlightToSection`), the section gap otherwise.
    private func gap(before index: Int, in sections: [Home.Section], hasTopPersonal: Bool) -> CGFloat {
        let afterSpotlight = index > 0 && sections[index - 1].kind == .spotlight
        guard afterSpotlight, !hasTopPersonal else { return pose.sectionGap }
        let slides = !sections[index - 1].items.isEmpty || sections[index - 1].failed
        return slides ? pose.spotlightToSection : Self.pageTop
    }

    /// The page's top without the Spotlight: clear of the status bar (the
    /// art runs under it).
    static let pageTop = Spacing.s64 + Spacing.s24
}
