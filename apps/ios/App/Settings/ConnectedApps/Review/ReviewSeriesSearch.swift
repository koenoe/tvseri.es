import Core
import SwiftUI

/// The app's search for an entry no series matched: its title as written,
/// series only, 250 ms after the last key; a found series fixes the entry
struct ReviewSeriesSearch: View {
    let words: ConnectionReview.Words.Search
    let onPick: (SearchResults.SeriesResult) -> Void

    @State private var query: String
    @State private var answer: Answer = .searching
    @FocusState private var focused: Bool
    @Environment(AppModel.self) private var model

    private enum Answer: Equatable {
        /// The field is empty: nothing to say
        case idle
        case searching
        case found([SearchResults.SeriesResult])
        case failed
    }

    init(query: String, words: ConnectionReview.Words.Search, onPick: @escaping (SearchResults.SeriesResult) -> Void) {
        _query = State(initialValue: query)
        self.words = words
        self.onPick = onPick
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s6) {
            ProfileLibraryFindField(title: words.placeholder, prompt: words.placeholder, query: $query, findFocus: $focused, style: .welcome()) { _ in }
            results
        }
        .task(id: query) { await search() }
        .onAppear { focused = true }
    }

    @ViewBuilder
    private var results: some View {
        switch answer {
        case .idle:
            EmptyView()
        case .searching:
            line(words.searching)
        case .failed:
            line(words.failed)
        case let .found(series) where series.isEmpty:
            line(words.none.replacing("{query}", with: query.trimmingCharacters(in: .whitespaces)))
        case let .found(series):
            VStack(spacing: 0) {
                ForEach(series.prefix(6)) { found in
                    Button { onPick(found) } label: {
                        HStack(spacing: Spacing.s12) {
                            Picture(found.poster, .poster, radius: 4)
                                .frame(width: 24, height: 36)
                                .accessibilityHidden(true)
                            Text(verbatim: found.title)
                                .kitFont(.bodySm, weight: .medium, size: 15, lineHeight: 22)
                                .foregroundStyle(.white)
                                .lineLimit(1)
                            Spacer(minLength: 0)
                            Text(verbatim: found.year)
                                .kitFont(.meta)
                                .monospacedDigit()
                                .foregroundStyle(.white.opacity(0.8))
                        }
                        .frame(minHeight: 48)
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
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
        guard !text.isEmpty else {
            answer = .idle
            return
        }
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
