import Core
import Foundation

/// The episode sheet's first frame: the real layout on a placeholder answer
/// (DESIGN.md, Loading), drawn `.placeholderState()`: a logo-less facts
/// column, six blank faces under the guest heading (the web's face ghosts)
/// and a short credits list, neutral words of real lengths. Decoded like the
/// app's other placeholders, so it has the answer's exact keys.
extension Episode {
    static let placeholder: Episode = {
        do {
            return try JSONDecoder().decode(Episode.self, from: Data(placeholderJSON.utf8))
        } catch {
            // Fixed text in the app: a broken one is a build mistake.
            fatalError("Episode placeholder doesn't decode: \(error)")
        }
    }()

    private static let placeholderJSON = #"""
{"airDateText":"Placeholder","code":"","credits":[{"people":[{"id":-1,"image":"","name":"Placeholder Pl","role":""}],"role":"Placeholder P"},{"people":[{"id":-2,"image":"","name":"Placeholder Pla","role":""}],"role":"Placeholder"},{"people":[{"id":-3,"image":"","name":"Placeholder Placeh","role":"Placeholder Pl"},{"id":-4,"image":"","name":"Placeholder Pla","role":"Placeholder"},{"id":-5,"image":"","name":"Placeholder Placeho","role":"Placeholder Place"},{"id":-6,"image":"","name":"Placeholder P","role":"Placeholder Pla"},{"id":-7,"image":"","name":"Placeholder Place","role":"Placeholde"},{"id":-8,"image":"","name":"Placeholder Pl","role":"Placeholder Placeh"}],"role":"Guest starring"}],"description":"","episodeNumber":0,"mark":"open","next":null,"position":"Placeholder Pl","previous":null,"rating":{"rated":false,"text":"Placehold"},"record":null,"runtime":"Pla","season":"Placeho","seasonNumber":0,"still":"","sub":null,"title":"Placeholder Placeh","airDate":""}
"""#
}
