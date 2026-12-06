import Core
import SwiftUI

/// The Remote as a sheet, in every pose until the anchored panel is built:
/// the web's white Remote, key for key, at one height that hugs its keys
/// (owner, 6 Dec: no larger detent, a swipe up doesn't grow it, a swipe
/// down dismisses). The keys are measured, bar included, and that height is
/// the sheet's only detent; a ScrollView keeps the largest text sizes
/// reachable when the keys outgrow the screen.
struct RemoteSheet: View {
    let series: Series

    @Environment(\.dismiss) private var dismiss
    @Environment(AppModel.self) private var model
    /// The keys' height plus the bar's: the sheet's one detent.
    @State private var height = RemoteMetrics.sheetEstimate

    var body: some View {
        NavigationStack {
            ScrollView {
                content
                    .padding(.horizontal, Spacing.s16)
                    .padding(.bottom, Spacing.s16)
            }
            .scrollBounceBehavior(.basedOnSize)
            // A detent is a height inside the sheet's safe area (UIKit's
            // custom detent), so the bar counts and the home indicator's
            // inset doesn't.
            .onScrollGeometryChange(for: CGFloat.self) { geometry in
                (geometry.contentSize.height + geometry.contentInsets.top).rounded(.up)
            } action: { _, measured in
                height = measured
            }
            .navigationTitle(series.title)
            .toolbarTitleDisplayMode(.inline)
            .toolbar {
                SheetClose { dismiss() }
            }
        }
        // The web's remote surface: white, its chrome drawn in ink.
        .environment(\.colorScheme, .light)
        .tint(Color(.ink))
        .presentationBackground(.white)
        .presentationDetents([.height(height)])
        .presentationDragIndicator(.visible)
        // Signed in from a key: the member's keys need the marking routes,
        // which the app doesn't have yet, so the sheet steps aside.
        .onChange(of: model.phase) { _, phase in
            if phase == .signedIn { dismiss() }
        }
    }

    @ViewBuilder private var content: some View {
        if model.phase == .signedIn {
            Text(.remoteMarkingLater)
                .kitFont(.body)
                .foregroundStyle(Color.rkText)
                .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            RemoteKeys()
                // The web's menu label, "Actions for The Bear", on the
                // group of keys.
                .accessibilityElement(children: .contain)
                .accessibilityLabel(Text(.remoteTitle(series.title)))
        }
    }
}
