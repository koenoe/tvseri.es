import Core
import SwiftUI

/// Signed-in member area: shows `@handle` and a native section picker matching
/// web's signed-in profile tabs (`Overview`, `Library`, `History`, `Stats`).
struct YouScreen: View {
    @Binding var section: YouSection

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose

    init(section: Binding<YouSection> = .constant(.overview)) {
        self._section = section
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s20) {
                if let me = model.me {
                    Text(.accountHandle(me.username))
                        .kitFont(.display)
                        .foregroundStyle(.white)
                        .accessibilityAddTraits(.isHeader)
                } else if model.phase == .signedIn {
                    Text(verbatim: "@placeholder")
                        .kitFont(.display)
                        .foregroundStyle(.white)
                        .placeholderState()
                } else {
                    Text(.tabYou)
                        .kitFont(.display)
                        .foregroundStyle(.white)
                        .accessibilityAddTraits(.isHeader)
                }

                if pose == .closed {
                    Menu {
                        ForEach(YouSection.allCases) { item in
                            Button {
                                section = item
                            } label: {
                                Label(item.title, systemImage: item.systemImage)
                            }
                        }
                    } label: {
                        HStack(spacing: Spacing.s8) {
                            Image(systemName: section.systemImage)
                                .font(.system(size: 14, weight: .semibold))
                            Text(section.title)
                                .kitFont(.bodySm, weight: .semibold)
                            Spacer(minLength: 0)
                            Image(systemName: "chevron.up.chevron.down")
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(.white.opacity(0.6))
                        }
                        .foregroundStyle(.white)
                        .padding(.horizontal, Spacing.s16)
                        .frame(minHeight: 44)
                        .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 12))
                    }
                    .sensoryFeedback(.selection, trigger: section)
                } else {
                    Picker("Section", selection: $section) {
                        ForEach(YouSection.allCases) { item in
                            Text(item.title).tag(item)
                        }
                    }
                    .pickerStyle(.segmented)
                    .sensoryFeedback(.selection, trigger: section)
                }

                VStack(alignment: .leading, spacing: Spacing.s8) {
                    Label(section.title, systemImage: section.systemImage)
                        .kitFont(.title3)
                        .foregroundStyle(.white)
                    Text(.youProfileLater)
                        .kitFont(.body)
                        .foregroundStyle(.white.opacity(0.8))
                }
                .padding(Spacing.s16)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 16))
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, Spacing.page)
            .padding(.top, Spacing.s24)
        }
        .background(Color(.ground))
    }
}
