import Core
import SwiftUI

/// Search manually (the web's `ManualSearch`): the title as written in the
/// app's search, series only, 250 ms after the last key; a found series
/// fixes the item, Skip skips it
struct ReviewSeriesSearch: View {
    let words: ConnectionReview.Words.Search
    let skipLabel: String
    let onPick: (SearchResults.SeriesResult) -> Void
    let onSkip: () -> Void

    @State private var query: String
    @State private var answer: Answer = .searching
    @FocusState private var focused: Bool
    @Environment(AppModel.self) private var model

    private enum Answer: Equatable {
        case searching
        case found([SearchResults.SeriesResult])
        case failed
    }

    init(query: String, words: ConnectionReview.Words.Search, skipLabel: String, onPick: @escaping (SearchResults.SeriesResult) -> Void, onSkip: @escaping () -> Void) {
        _query = State(initialValue: query)
        self.words = words
        self.skipLabel = skipLabel
        self.onPick = onPick
        self.onSkip = onSkip
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            HStack(spacing: Spacing.s8) {
                ProfileLibraryFindField(title: words.placeholder, prompt: words.placeholder, query: $query, findFocus: $focused) { _ in }
                Button(action: onSkip) { Text(verbatim: skipLabel) }
                    .buttonStyle(BorderedCapsule(size: .xs, leadingIcon: false))
            }
            results
        }
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, Spacing.s12)
        .background(.black.opacity(0.22), in: .rect(cornerRadius: 12))
        .task(id: query) { await search() }
        .onAppear { focused = true }
    }

    @ViewBuilder
    private var results: some View {
        switch answer {
        case .searching:
            line(words.searching)
        case .failed:
            line(words.failed)
        case let .found(series) where series.isEmpty:
            line(words.none.replacing("{query}", with: query.trimmingCharacters(in: .whitespaces)))
        case let .found(series):
            FlowLayout {
                ForEach(series) { show in
                    Button { onPick(show) } label: {
                        Text(verbatim: show.year.isEmpty ? show.title : "\(show.title) · \(show.year)")
                    }
                    .buttonStyle(FilledCapsule(wide: true))
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityLabel(Text(verbatim: words.found.replacing("{n}", with: "\(series.count)")))
        }
    }

    private func line(_ text: String) -> some View {
        Text(verbatim: text)
            .kitFont(.meta)
            .foregroundStyle(.white.opacity(0.8))
            .fixedSize(horizontal: false, vertical: true)
    }

    private func search() async {
        let text = query.trimmingCharacters(in: .whitespaces)
        guard !text.isEmpty else { return }
        try? await Task.sleep(for: .milliseconds(250))
        guard !Task.isCancelled else { return }
        answer = .searching
        do throws(LoadError) {
            let results = try await model.search(text)
            guard !Task.isCancelled else { return }
            answer = .found(results.series)
        } catch {
            guard !Task.isCancelled else { return }
            answer = .failed
        }
    }
}
