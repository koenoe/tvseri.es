import Core
import SwiftUI

/// Up next as a page of its own (`X-hub-root`, open wide's right side): the
/// card, In progress and the Paused lane.
struct LibraryUpNextPage: View {
    @Bindable var session: ProfileSession

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : Spacing.s20) {
                LibraryHubSections(session: session, placement: .page)
            }
            .padding(.horizontal, Spacing.page)
            .padding(.top, Spacing.s16)
            .padding(.bottom, Spacing.s64)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .scrollIndicators(.hidden)
        // Search's keyboard comes up over the page, never into it (DESIGN.md).
        .ignoresSafeArea(.keyboard)
        .background(Color(.ground))
        .navigationTitle(LibraryDestination.upNext.title)
        .toolbarTitleDisplayMode(.inline)
        // The section's own "Up next" heads the page; the title stays for VoiceOver.
        .toolbar(removing: .title)
        .refreshable { await session.loadOverview(model: model, force: true) }
    }
}
