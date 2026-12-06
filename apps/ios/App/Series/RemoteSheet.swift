import AuthenticationServices
import Core
import SwiftUI

/// The Remote as a sheet (closed and held tall; open wide too until the
/// anchored panel is built): the web's white Remote, key for key. Signed out
/// it holds the web's four keys (Watched next episode, Edit watch history,
/// Add to favourites, Add to watchlist), each opening the sign-in sheet, as
/// the web's tile Remote signed out.
struct RemoteSheet: View {
    let series: Series

    @Environment(\.dismiss) private var dismiss
    @Environment(AppModel.self) private var model

    var body: some View {
        NavigationStack {
            ScrollView {
                Group {
                    if model.phase == .signedIn {
                        Text(.remoteMarkingLater)
                            .kitFont(.body)
                            .foregroundStyle(Color(.ground))
                            .frame(maxWidth: .infinity, alignment: .leading)
                    } else {
                        RemoteKeys()
                    }
                }
                .padding(Spacing.s16)
            }
            .scrollBounceBehavior(.basedOnSize)
            .navigationTitle(series.title)
            .toolbarTitleDisplayMode(.inline)
            .toolbar {
                SheetClose { dismiss() }
            }
        }
        .accessibilityLabel(Text(.remoteTitle(series.title)))
        // The web's remote surface: white, its chrome drawn in ink.
        .environment(\.colorScheme, .light)
        .tint(Color(.ink))
        .presentationBackground(.white)
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        // Signed in from a key: the member's keys need the marking routes,
        // which the app doesn't have yet, so the sheet steps aside.
        .onChange(of: model.phase) { _, phase in
            if phase == .signedIn { dismiss() }
        }
    }
}
