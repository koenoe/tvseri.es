import Core
import SwiftUI

/// Year-in-review Stats screen (`StatsBody` + `sections.tsx`), orchestrating all
/// web sections cleanly across Closed, Held Tall, and Open Wide Duo poses.
struct ProfileStatsView: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter
    var onOpenYears: () -> Void = {}
    /// The Library's Your year picks the year from a toolbar pull-down.
    var yearInToolbar = false

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        // The picker reads whichever year is loaded, so it stays while the
        // picked year loads or fails; the numbers below are only ever the
        // picked year's (`session.stats`). Before any answer, and while a
        // picked year loads, the real sections draw on a placeholder answer
        // (one tree, a pulse per section).
        if session.anyStats == nil, session.statsError != nil, !session.loadingStats {
            retry
                .padding(.horizontal, Spacing.page)
        } else {
            let loading = session.anyStats == nil
            let anyStats = session.anyStats ?? .placeholder
            let sectionGap: CGFloat = kitWide ? 64 : Spacing.s48

            LazyVStack(alignment: .leading, spacing: sectionGap) {
                if !yearInToolbar, !anyStats.years.isEmpty {
                    ProfileStatsYearPicker(
                        selectedYear: session.selectedStatsYear,
                        currentYear: session.currentYear,
                        years: anyStats.years,
                        onSelectYear: { year in
                            session.selectedStatsYear = year
                            Task { await session.loadStats(year: year, model: model) }
                        },
                        onOpenMore: onOpenYears
                    )
                    .placeholderState(loading)
                    .recordsSnapshotFrame("stats-years")
                    .padding(.bottom, -Spacing.s16)
                }

                if let stats = session.stats {
                    yearBody(stats)
                } else if session.statsError != nil, !session.loadingStats {
                    retry
                } else {
                    let yearLoading = placeholder(year: session.selectedStatsYear)
                    yearBody(yearLoading)
                        .placeholderState()
                }
            }
            .padding(.horizontal, Spacing.page)
            .snapshotFramePrefix(loading ? "placeholder-" : "")
        }
    }

    /// The placeholder answer as the picked year's.
    private func placeholder(year: Int) -> ProfileStats {
        var stats = ProfileStats.placeholder
        stats.year = year
        stats.isCurrentYear = year == session.currentYear
        return stats
    }

    private var retry: some View {
        RetryLine(message: "Stats didn’t load.") {
            Task { await session.loadStats(model: model, force: true) }
        }
    }

    /// A section of the answer this build couldn't read: the web's failed
    /// block in its place (`ProfileStats` decodes its sections one by one).
    private func failed(_ title: String) -> some View {
        RetryLine(message: "\(title) didn’t load.", minHeight: 160) {
            Task { await session.loadStats(model: model, force: true) }
        }
    }

    @ViewBuilder
    private func yearBody(_ stats: ProfileStats) -> some View {
        let shareURL = stats.hasShareCard
            ? stats.shareCardPath.flatMap { model.webURL($0) }
            : nil

        if let glance = stats.glance {
            ProfileStatsGlanceSection(
                year: stats.year,
                glance: glance,
                shareURL: shareURL
            )
            .recordsSnapshotFrame("stats-glance")
        } else {
            failed("\(String(stats.year)) at a glance")
        }

        if stats.empty {
            emptyYearCard(stats)
        } else {
            statsSections(stats)
        }
    }

    @ViewBuilder
    private func emptyYearCard(_ stats: ProfileStats) -> some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text("Nothing logged in \(String(stats.year))")
                .kitFont(.title3)
                .foregroundStyle(.white)
            if let latest = stats.latestNonEmptyYear {
                Button("Jump to \(String(latest))") {
                    Task { await session.loadStats(year: latest, model: model) }
                }
                .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Spacing.s20)
        .background(.black.opacity(0.22), in: shape)
    }

    @ViewBuilder
    private func statsSections(_ stats: ProfileStats) -> some View {
        if let shows = stats.shows {
            if !shows.items.isEmpty {
                ProfileStatsShowsGanttSection(
                    shows: shows,
                    year: stats.year,
                    isCurrentYear: stats.isCurrentYear,
                    currentWeekIndex: stats.glance?.currentWeekIndex
                )
                .recordsSnapshotFrame("stats-shows")
            }
        } else {
            failed("The year in series")
        }

        if let firstAndLast = stats.firstAndLast {
            if firstAndLast.first != nil || firstAndLast.last != nil {
                ProfileStatsFirstAndLastSection(firstAndLast: firstAndLast)
                    .recordsSnapshotFrame("stats-first-last")
            }
        } else {
            failed("First and last")
        }

        if let finished = stats.finished {
            if !finished.items.isEmpty {
                ProfileStatsFinishedSection(finished: finished, year: stats.year)
                    .recordsSnapshotFrame("stats-finished")
            }
        } else {
            failed("Finished in \(String(stats.year))")
        }

        if let everyDay = stats.everyDay {
            if !everyDay.days.isEmpty {
                ProfileStatsEveryDaySection(everyDay: everyDay, year: stats.year)
                    .recordsSnapshotFrame("stats-every-day")
            }
        } else {
            failed("Every day")
        }

        let genres = stats.genres ?? []
        if kitWide {
            whenAndBiggestNight(stats)

            if let newOrBack = stats.newOrBack, !genres.isEmpty {
                HStack(alignment: .top, spacing: Spacing.s20) {
                    ProfileStatsNewOrBackSection(data: newOrBack)
                        .frame(maxWidth: .infinity)
                        .recordsSnapshotFrame("stats-new")
                    ProfileStatsGenresSection(genres: genres)
                        .frame(maxWidth: .infinity)
                        .recordsSnapshotFrame("stats-genres")
                }
            } else if let newOrBack = stats.newOrBack {
                ProfileStatsNewOrBackSection(data: newOrBack)
            } else if !genres.isEmpty {
                ProfileStatsGenresSection(genres: genres)
            }
        } else {
            whenWatches(stats)

            if let biggestNight = stats.biggestNight {
                ProfileStatsBiggestNightSection(night: biggestNight)
                    .recordsSnapshotFrame("stats-night")
            }

            if !genres.isEmpty {
                ProfileStatsGenresSection(genres: genres)
                    .recordsSnapshotFrame("stats-genres")
            }
        }
        if stats.genres == nil {
            failed("Genres")
        }

        if let services = stats.services {
            if !services.used.isEmpty || !services.unused.isEmpty {
                ProfileStatsServicesSection(services: services)
                    .recordsSnapshotFrame("stats-services")
            }
        } else {
            failed("Services")
        }

        if kitWide {
            if let countries = stats.countries {
                if !countries.items.isEmpty {
                    ProfileStatsCountriesSection(countries: countries)
                        .recordsSnapshotFrame("stats-map")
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
                .recordsSnapshotFrame("stats-popular")
            }
        } else {
            failed("Popular unwatched")
        }
    }

    @ViewBuilder
    private func whenWatches(_ stats: ProfileStats) -> some View {
        if let when = stats.when {
            ProfileStatsWhenWatchesSection(when: when, username: stats.identity.username)
                .recordsSnapshotFrame("stats-when")
        } else {
            failed("When \(stats.identity.username) watches")
        }
    }

    @ViewBuilder
    private func whenAndBiggestNight(_ stats: ProfileStats) -> some View {
        if let biggestNight = stats.biggestNight {
            HStack(alignment: .top, spacing: Spacing.s20) {
                whenWatches(stats)
                    .frame(maxWidth: .infinity)
                ProfileStatsBiggestNightSection(night: biggestNight)
                    .frame(maxWidth: .infinity)
                    .recordsSnapshotFrame("stats-night")
            }
        } else {
            whenWatches(stats)
        }
    }
}
