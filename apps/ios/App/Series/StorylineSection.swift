import Core
import SwiftUI

/// Storyline: the whole description, with its keywords beside it open wide
/// (the web pairs them) and under it otherwise.
struct StorylineSection: View {
    let series: Series

    var body: some View {
        if !series.description.isEmpty || !series.keywords.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                SectionHeader(title: .seriesStoryline)
                FoldPanes {
                    Text(series.description)
                        .kitFont(.body)
                        .foregroundStyle(.white.opacity(0.8))
                        .fixedSize(horizontal: false, vertical: true)
                } trailing: {
                    KeywordChips(keywords: series.keywords)
                }
            }
        }
    }
}

/// The web's keyword chips: 32 tall, white/3.5 with a white/5 rim. Words
/// only for now (the genre and keyword pages come later).
struct KeywordChips: View {
    let keywords: [String]

    var body: some View {
        FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
            ForEach(keywords, id: \.self) { keyword in
                Text(keyword)
                    .kitFont(.caption, weight: .medium)
                    .foregroundStyle(.white.opacity(0.8))
                    .padding(.horizontal, Spacing.s12)
                    .frame(minHeight: 32)
                    .background(.white.opacity(0.035), in: .capsule)
                    .overlay { Capsule().strokeBorder(.white.opacity(0.05), lineWidth: 1) }
            }
        }
    }
}

/// The whole description, from Read more: a plain sheet, as the web's phone.
struct StorylineSheet: View {
    let series: Series

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.s24) {
                    Text(series.description)
                        .kitFont(.body)
                        .foregroundStyle(.primary)
                    KeywordChips(keywords: series.keywords)
                }
                .padding(.horizontal, Spacing.s24)
                .padding(.bottom, Spacing.s24)
            }
            .navigationTitle(Text(.seriesStoryline))
            .toolbarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(role: .close) { dismiss() }
                }
            }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
    }
}
