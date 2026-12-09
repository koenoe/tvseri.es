import Core
import SwiftUI

/// Year-in-review Stats screen (`StatsBody` + `sections.tsx`), orchestrating all
/// web sections cleanly across Closed, Held Tall, and Open Wide Duo poses.
struct ProfileStatsView: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @State private var yearsSheetPresented = false

    var body: some View {
        if let stats = session.stats {
            let sectionGap: CGFloat = kitWide ? 64 : Spacing.s48
            let shareURL = stats.hasShareCard
                ? stats.shareCardPath.flatMap { model.webURL($0) }
                : nil

            VStack(alignment: .leading, spacing: sectionGap) {
                if !stats.years.isEmpty {
                    ProfileStatsYearPicker(
                        selectedYear: stats.year,
                        isCurrentYear: stats.isCurrentYear,
                        years: stats.years,
                        onSelectYear: { year in
                            Task { await session.loadStats(year: year, model: model) }
                        },
                        onOpenMore: { yearsSheetPresented = true }
                    )
                    .padding(.bottom, -Spacing.s16)
                }

                ProfileStatsGlanceSection(
                    year: stats.year,
                    glance: stats.glance,
                    shareURL: shareURL
                )

                if stats.empty {
                    emptyYearCard(stats)
                } else {
                    statsSections(stats)
                }
            }
            .padding(.horizontal, Spacing.page)
            .sheet(isPresented: $yearsSheetPresented) {
                ProfileStatsYearsSheet(
                    years: stats.years,
                    selectedYear: stats.year,
                    onPickYear: { year in
                        yearsSheetPresented = false
                        Task { await session.loadStats(year: year, model: model) }
                    },
                    onClose: { yearsSheetPresented = false }
                )
            }
        } else if session.statsError != nil {
            RetryLine(message: "Stats didn’t load.") {
                Task { await session.loadStats(model: model, force: true) }
            }
            .padding(.horizontal, Spacing.page)
        } else {
            statsSkeleton
                .padding(.horizontal, Spacing.page)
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
        if !stats.shows.items.isEmpty {
            ProfileStatsShowsGanttSection(shows: stats.shows)
        }

        if stats.firstAndLast.first != nil || stats.firstAndLast.last != nil {
            ProfileStatsFirstAndLastSection(firstAndLast: stats.firstAndLast)
        }

        if !stats.finished.items.isEmpty {
            ProfileStatsFinishedSection(finished: stats.finished, year: stats.year)
        }

        if !stats.everyDay.days.isEmpty {
            ProfileStatsEveryDaySection(everyDay: stats.everyDay, year: stats.year)
        }

        if kitWide {
            if let biggestNight = stats.biggestNight {
                HStack(alignment: .top, spacing: Spacing.s20) {
                    ProfileStatsWhenWatchesSection(when: stats.when, username: stats.identity.username)
                        .frame(maxWidth: .infinity)
                    ProfileStatsBiggestNightSection(night: biggestNight)
                        .frame(maxWidth: .infinity)
                }
            } else {
                ProfileStatsWhenWatchesSection(when: stats.when, username: stats.identity.username)
            }

            if let newOrBack = stats.newOrBack, !stats.genres.isEmpty {
                HStack(alignment: .top, spacing: Spacing.s20) {
                    ProfileStatsNewOrBackSection(data: newOrBack)
                        .frame(maxWidth: .infinity)
                    ProfileStatsGenresSection(genres: stats.genres)
                        .frame(maxWidth: .infinity)
                }
            } else if let newOrBack = stats.newOrBack {
                ProfileStatsNewOrBackSection(data: newOrBack)
            } else if !stats.genres.isEmpty {
                ProfileStatsGenresSection(genres: stats.genres)
            }
        } else {
            ProfileStatsWhenWatchesSection(when: stats.when, username: stats.identity.username)

            if let biggestNight = stats.biggestNight {
                ProfileStatsBiggestNightSection(night: biggestNight)
            }

            if !stats.genres.isEmpty {
                ProfileStatsGenresSection(genres: stats.genres)
            }
        }

        if !stats.services.used.isEmpty || !stats.services.unused.isEmpty {
            ProfileStatsServicesSection(services: stats.services)
        }

        if kitWide && !stats.countries.items.isEmpty {
            ProfileStatsCountriesSection(countries: stats.countries)
        }

        if !stats.popularUnwatched.isEmpty {
            ProfileStatsPopularUnwatchedSection(
                session: session,
                items: stats.popularUnwatched,
                toast: toast
            )
        }
    }

    private var statsSkeleton: some View {
        VStack(spacing: Spacing.s20) {
            Ghost(shape: .rect(cornerRadius: 16)).frame(height: 180)
            Ghost(shape: .rect(cornerRadius: 16)).frame(height: 220)
            Ghost(shape: .rect(cornerRadius: 16)).frame(height: 160)
        }
        .placeholderState()
    }
}
