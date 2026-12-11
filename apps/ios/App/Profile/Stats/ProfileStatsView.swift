import Core
import SwiftUI

/// Year-in-review Stats screen (`StatsBody` + `sections.tsx`), orchestrating all
/// web sections cleanly across Closed, Held Tall, and Open Wide Duo poses.
struct ProfileStatsView: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @Environment(\.libraryIsOwner) private var isOwner

    /// The web's `md` (768 px window): the wide form only in a column that
    /// has its room. Beside the Library's sidebar open wide (about 480 pt)
    /// the page is the phone's form; with 53 bars 10 pt apart and three
    /// tiles a row it had no room for the bars or the tiles' names (owner on
    /// the Duo, 10 Dec). A host whose column can be narrower than the window
    /// sets `kitWide` from it (`LibraryYearPage`). Beside the sidebar it is
    /// never the wide form, whatever the column measures: the Library's
    /// split view lays its detail out at the window's width for a pass
    /// before it tiles it again (`LibrarySplitForm`), and the year drew the
    /// wide form for that pass, then jumped to the phone's.
    nonisolated static let wideColumn: CGFloat = 700

    nonisolated static func wideForm(windowWide: Bool, sidebarBeside: Bool, column: CGFloat) -> Bool {
        windowWide && !sidebarBeside && column >= wideColumn
    }

    var body: some View {
        page
            // The year's Share is a toolbar action, beside Back (owner,
            // 10 Dec: native toolbar buttons only, no inline copies).
            .tabToolbar { yearShare }
    }

    /// Share for the picked year where it has its card (the web's
    /// `hasShareCard`): the same link the year's card shares, through the
    /// one `ShareToolbarItem` Series and Person use. Disabled until the
    /// year lands and hidden for a year with no card, never created late.
    private var yearShare: some ToolbarContent {
        let shown = session.stats ?? Self.placeholder(year: session.selectedStatsYear, currentYear: session.currentYear)
        let url = Self.shareURL(shown, model: model)
        let year = String(shown.year)
        return ShareToolbarItem(
            url: session.stats == nil ? nil : url,
            accessibilityLabel: isOwner ? "Share your \(year)" : "Share @\(session.username)’s \(year)",
            isHidden: url == nil
        )
    }

    @ViewBuilder
    private var page: some View {
        // The numbers are only ever the picked year's (`session.stats`); the
        // year is picked from the page's Filter sheet (owner, 10 Dec: no
        // pills). Until they land the same sections
        // draw on a placeholder answer, in the same branch (one tree, so
        // nothing is rebuilt or moves when the answer lands), each block its
        // own pulse. A year switch shows the picked year's ghosts, as the
        // web's year switch shows the year's skeleton under a kept head.
        let slot = Self.slot(
            hasYear: session.stats != nil,
            hasAnyYear: session.anyStats != nil,
            failed: session.statsError != nil
        )
        if slot == .pageFailed {
            retry
                .padding(.horizontal, Spacing.page)
        } else {
            let yearLoading = slot == .ghosts
            let yearFailed = slot == .yearFailed
            let shown = session.stats ?? Self.placeholder(year: session.selectedStatsYear, currentYear: session.currentYear)
            let sectionGap: CGFloat = kitWide ? 64 : Spacing.s48

            LazyVStack(alignment: .leading, spacing: sectionGap) {
                if yearFailed {
                    retry
                } else {
                    yearBody(shown, loading: yearLoading)
                }
            }
            .padding(.horizontal, Spacing.page)
            .snapshotFramePrefix(yearLoading ? "placeholder-" : "")
        }
    }

    /// What the picked year's place draws.
    enum Slot: Equatable {
        /// No year has an answer and the read failed: the page's Try again.
        case pageFailed
        /// The year's answer is still to come: its ghosts.
        case ghosts
        /// Another year is drawn and this one failed: its Try again.
        case yearFailed
        case loaded
    }

    /// A read clears the year's failure as it starts, save its Try again
    /// (`ProfileSession.retry`): that failure stands, busy, until the answer.
    static func slot(hasYear: Bool, hasAnyYear: Bool, failed: Bool) -> Slot {
        if hasYear { return .loaded }
        guard failed else { return .ghosts }
        return hasAnyYear ? .yearFailed : .pageFailed
    }

    /// The placeholder answer as `year`'s, with Share where the year has its
    /// card (the web's `hasShareCard`: up to last year, and this year from
    /// 1 December), so the toolbar's Share is there from the first frame.
    static func placeholder(year: Int, currentYear: Int, now: Date = .now) -> ProfileStats {
        var stats = ProfileStats.placeholder
        stats.year = year
        stats.isCurrentYear = year == currentYear
        var utc = Calendar(identifier: .gregorian)
        utc.timeZone = .gmt
        let today = utc.dateComponents([.year, .month], from: now)
        let lastCardYear = today.month == 12 ? (today.year ?? year) : (today.year ?? year) - 1
        stats.hasShareCard = year <= lastCardYear
        stats.shareCardPath = stats.hasShareCard ? "/u/placeholder/stats/\(year)" : nil
        return stats
    }

    /// The year's share card on the web, where the year has one.
    static func shareURL(_ stats: ProfileStats, model: AppModel) -> URL? {
        stats.hasShareCard ? stats.shareCardPath.flatMap { model.webURL($0) } : nil
    }

    private var retry: some View {
        RetryLine(message: "Stats didn’t load.") {
            await session.retry(.stats, model: model)
        }
    }

    /// A section of the answer this build couldn't read: the web's failed
    /// block in its place (`ProfileStats` decodes its sections one by one).
    private func failed(_ title: String) -> some View {
        RetryLine(message: "\(title) didn’t load.", minHeight: 160) {
            await session.retry(.stats, model: model)
        }
    }

    @ViewBuilder
    private func yearBody(_ stats: ProfileStats, loading: Bool) -> some View {
        if let glance = stats.glance {
            ProfileStatsGlanceSection(year: stats.year, glance: glance)
            .statsBlock("stats-glance", loading: loading)
        } else {
            failed("\(String(stats.year)) at a glance")
        }

        if stats.empty {
            emptyYearCard(stats)
        } else {
            statsSections(stats, loading: loading)
        }
    }

    /// The web's `EmptyYear`: the header and tiles stay, the blocks give
    /// way to one quiet line and a link to the newest year with stats.
    private func emptyYearCard(_ stats: ProfileStats) -> some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        return VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(Self.emptyYearLine(username: session.username, year: stats.year))
                .kitFont(.body)
                .foregroundStyle(.white.opacity(0.8))
            if let latest = stats.latestNonEmptyYear {
                HeadLink(title: "See \(String(latest))") {
                    session.pickStatsYear(latest, model: model)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(18)
        .background(.black.opacity(0.22), in: shape)
        .recordsSnapshotFrame("stats-empty-year")
    }

    /// "mara has nothing logged with a date in 2024." (`EmptyYear`).
    static func emptyYearLine(username: String, year: Int) -> String {
        "\(username) has nothing logged with a date in \(String(year))."
    }

    @ViewBuilder
    private func statsSections(_ stats: ProfileStats, loading: Bool) -> some View {
        if let shows = stats.shows {
            if !shows.items.isEmpty {
                ProfileStatsShowsGanttSection(
                    shows: shows,
                    sortMode: session.statsShowsByHours ? .hours : .order,
                    year: stats.year,
                    isCurrentYear: stats.isCurrentYear,
                    currentWeekIndex: stats.glance?.currentWeekIndex
                )
                .statsBlock("stats-shows", loading: loading)
            }
        } else {
            failed("The year in series")
        }

        if let firstAndLast = stats.firstAndLast {
            if firstAndLast.first != nil || firstAndLast.last != nil {
                ProfileStatsFirstAndLastSection(firstAndLast: firstAndLast)
                    .statsBlock("stats-first-last", loading: loading)
            }
        } else {
            failed("First and last")
        }

        if let finished = stats.finished {
            if !finished.items.isEmpty {
                ProfileStatsFinishedSection(finished: finished, year: stats.year)
                    .statsBlock("stats-finished", loading: loading)
            }
        } else {
            failed("Finished in \(String(stats.year))")
        }

        if let everyDay = stats.everyDay {
            if !everyDay.days.isEmpty {
                ProfileStatsEveryDaySection(everyDay: everyDay, year: stats.year)
                    .statsBlock("stats-every-day", loading: loading)
            }
        } else {
            failed("Every day")
        }

        let genres = stats.genres ?? []
        if kitWide {
            whenAndBiggestNight(stats, loading: loading)

            if let newOrBack = stats.newOrBack, !genres.isEmpty {
                HStack(alignment: .top, spacing: Spacing.s20) {
                    ProfileStatsNewOrBackSection(data: newOrBack)
                        .frame(maxWidth: .infinity)
                        .statsBlock("stats-new", loading: loading)
                    ProfileStatsGenresSection(genres: genres)
                        .frame(maxWidth: .infinity)
                        .statsBlock("stats-genres", loading: loading)
                }
            } else if let newOrBack = stats.newOrBack {
                ProfileStatsNewOrBackSection(data: newOrBack)
                    .statsBlock("stats-new", loading: loading)
            } else if !genres.isEmpty {
                ProfileStatsGenresSection(genres: genres)
                    .statsBlock("stats-genres", loading: loading)
            }
        } else {
            whenWatches(stats, loading: loading)

            if let biggestNight = stats.biggestNight {
                ProfileStatsBiggestNightSection(night: biggestNight)
                    .statsBlock("stats-night", loading: loading)
            }

            if !genres.isEmpty {
                ProfileStatsGenresSection(genres: genres)
                    .statsBlock("stats-genres", loading: loading)
            }
        }
        if stats.genres == nil {
            failed("Genres")
        }

        if let services = stats.services {
            if !services.used.isEmpty || !services.unused.isEmpty {
                ProfileStatsServicesSection(services: services)
                    .statsBlock("stats-services", loading: loading)
            }
        } else {
            failed("Services")
        }

        if kitWide {
            if let countries = stats.countries {
                if !countries.items.isEmpty {
                    ProfileStatsCountriesSection(countries: countries)
                        .statsBlock("stats-map", loading: loading)
                }
            } else {
                failed("Where the series are from")
            }
        }

        if let popularUnwatched = stats.popularUnwatched {
            if !popularUnwatched.isEmpty {
                ProfileStatsPopularUnwatchedSection(
                    items: popularUnwatched,
                    toast: toast
                )
                .statsBlock("stats-popular", loading: loading)
            }
        } else {
            failed("Popular unwatched")
        }
    }

    @ViewBuilder
    private func whenWatches(_ stats: ProfileStats, loading: Bool) -> some View {
        if let when = stats.when {
            ProfileStatsWhenWatchesSection(when: when, username: stats.identity.username)
                .statsBlock("stats-when", loading: loading)
        } else {
            failed("When \(stats.identity.username) watches")
        }
    }

    @ViewBuilder
    private func whenAndBiggestNight(_ stats: ProfileStats, loading: Bool) -> some View {
        if let biggestNight = stats.biggestNight {
            HStack(alignment: .top, spacing: Spacing.s20) {
                whenWatches(stats, loading: loading)
                    .frame(maxWidth: .infinity)
                ProfileStatsBiggestNightSection(night: biggestNight)
                    .frame(maxWidth: .infinity)
                    .statsBlock("stats-night", loading: loading)
            }
        } else {
            whenWatches(stats, loading: loading)
        }
    }
}

private extension View {
    /// One Stats block: its own pulse while its year loads, on this one view
    /// (never a builder's several, which the pulse would stack), and its
    /// frame under the web's block name.
    func statsBlock(_ name: String, loading: Bool) -> some View {
        placeholderState(loading)
            .recordsSnapshotFrame(name)
    }
}
