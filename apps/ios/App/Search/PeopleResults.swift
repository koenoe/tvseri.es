import Core
import SwiftUI

/// People: closed and held tall a sideways strip of 96 pt cells (a 64 pt
/// face, the name over two lines, the role); open wide the desktop cells on
/// the series' columns, with what they're known for. The person page isn't
/// built yet, so a person opens nothing.
struct PeopleResults: View {
    let people: [SearchResults.PersonResult]

    @Environment(\.pose) private var pose

    var body: some View {
        if pose == .wide {
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 12, alignment: .top), count: 5), alignment: .leading, spacing: 24) {
                ForEach(people) { person in
                    PersonCell(person: person, face: 72, showsKnownFor: true)
                }
            }
        } else {
            ScrollView(.horizontal) {
                HStack(alignment: .top, spacing: 12) {
                    ForEach(people) { person in
                        PersonCell(person: person, face: 64, showsKnownFor: false)
                            .frame(width: 96)
                    }
                }
            }
            .scrollIndicators(.hidden)
            .scrollClipDisabled()
        }
    }
}
