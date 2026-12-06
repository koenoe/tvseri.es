import Core
import SwiftUI

/// Cast and crew from the faces: a native sheet (medium and large, grabber)
/// with the cast, then the crew in IMDb's sections. People are text until
/// the person page exists, so no row is a dead-end button.
struct CreditsSheet: View {
    let series: Series

    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var credits: Credits?
    @State private var failed = false

    var body: some View {
        NavigationStack {
            content
                .navigationTitle(Text(.castAndCrew))
                .navigationSubtitle(credits?.count ?? "")
                .toolbarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button(role: .close) { dismiss() }
                    }
                }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .task { await load() }
    }

    @ViewBuilder private var content: some View {
        if let credits {
            List {
                if !credits.cast.isEmpty {
                    Section(String(localized: .castHeading)) {
                        ForEach(credits.cast) { PersonRow(person: $0) }
                    }
                }
                ForEach(Array(credits.crew.enumerated()), id: \.offset) { _, section in
                    Section(section.title) {
                        ForEach(section.people) { PersonRow(person: $0) }
                    }
                }
            }
            .scrollContentBackground(.hidden)
        } else if failed {
            RetryLine(message: .castUnavailable) {
                Task { await load() }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            ProgressView()
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private func load() async {
        failed = false
        credits = credits ?? model.stored(.credits(of: series.id))
        do {
            credits = try await model.load(.credits(of: series.id))
        } catch {
            failed = credits == nil
        }
    }
}

/// A name and its role or character, as text.
private struct PersonRow: View {
    let person: Person

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(person.name)
                .kitFont(.bodySm, weight: .medium)
            if !person.role.isEmpty {
                Text(person.role)
                    .kitFont(.meta)
                    .foregroundStyle(.secondary)
            }
        }
        .accessibilityElement(children: .combine)
    }
}
