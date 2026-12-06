import Core
import Foundation

/// What a screen shows before its first answer: the real components on
/// placeholder answers, drawn `.redacted(reason: .placeholder)` with the
/// shared pulse, so the first frame has the loaded page's boxes and nothing
/// moves when the answer lands (TOKENS.md §7). Shaped from the contract
/// fixtures: the same keys and counts, empty art, neutral words; the
/// synopsis long enough to fill its three lines and Read more, as a real one.
/// Home's sections in the page's order; New this week's first backdrop is a
/// non-URL blank, so its wide lead keeps its ghost (the web's skeleton).
extension Home {
    static let placeholder: Home = Placeholders.decode(Placeholders.home)
}

extension Series {
    static let placeholder: Series = Placeholders.decode(Placeholders.series)

    /// The placeholder on the opening tile's colour, so the loading page's
    /// ground and hero shade are the series' own from the push's first frame
    /// (DESIGN.md, Motion: Ground). Without a colour, the plain placeholder.
    @MainActor static func placeholder(ground: String) -> Series {
        guard HexColor(ground) != nil else { return placeholder }
        if let kept = Placeholders.grounded[ground] { return kept }
        let series: Series = Placeholders.decode(Placeholders.series.replacing(#""backdropColor":"""#, with: #""backdropColor":"\#(ground)""#))
        Placeholders.grounded[ground] = series
        return series
    }
}

private enum Placeholders {
    /// `Series.placeholder(ground:)`'s answers, one per colour seen.
    @MainActor static var grounded: [String: Series] = [:]

    static func decode<Value: Decodable>(_ json: String) -> Value {
        do {
            return try JSONDecoder().decode(Value.self, from: Data(json.utf8))
        } catch {
            // Fixed text in the app: a broken one is a build mistake, which
            // PlaceholderTests catches before it ships.
            fatalError("Placeholder answer doesn't decode as \(Value.self): \(error)")
        }
    }

    static let home = #"""
{"day":"","sections":[{"failed":false,"items":[{"airDate":"","backdrop":"","color":"","facts":["Plac","Placehol","Placeholder Plac"],"id":-1,"label":"Placeholder Placehold","line":"Placeholder Placeholder Placeholder Placeholder Pl","logo":"","poster":"","title":"Placehol"}],"kind":"spotlight","subtitle":"Plac","title":"Placeholder Placeh"},{"failed":false,"items":[{"airDate":"","backdrop":"","color":"","facts":[],"id":-1,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Placehold"},{"airDate":"","backdrop":"","color":"","facts":[],"id":-2,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Placeholder"},{"airDate":"","backdrop":"","color":"","facts":[],"id":-3,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Plac"},{"airDate":"","backdrop":"","color":"","facts":[],"id":-4,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Placehol"},{"airDate":"","backdrop":"","color":"","facts":[],"id":-5,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Placeholder"},{"airDate":"","backdrop":"","color":"","facts":[],"id":-6,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Placeholder Placehold"},{"airDate":"","backdrop":"","color":"","facts":[],"id":-7,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Placeholder Plac"},{"airDate":"","backdrop":"","color":"","facts":[],"id":-8,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Placeho"}],"kind":"top-picks","subtitle":"Plac","title":"Placeholder Placeholde"},{"failed":false,"items":[{"airDate":"","backdrop":"","color":"","facts":["Placehol","Placeho","Placeholde"],"id":-1,"label":"","line":"Placeholder Placeholder Placeh","logo":"","poster":"","title":"Placeholder"},{"airDate":"","backdrop":"","color":"","facts":["Placehol","Placeho","Placeholde"],"id":-2,"label":"","line":"Placeholder Placeholder Placeh","logo":"","poster":"","title":"Placehold"},{"airDate":"","backdrop":"","color":"","facts":["Placehol","Placeho","Placeholde"],"id":-3,"label":"","line":"Placeholder Placeholder Placeh","logo":"","poster":"","title":"Placeholder Pl"},{"airDate":"","backdrop":"","color":"","facts":["Placehol","Placeho","Placeholde"],"id":-4,"label":"","line":"Placeholder Placeholder Placeh","logo":"","poster":"","title":"Placeholder"},{"airDate":"","backdrop":"","color":"","facts":["Placehol","Placeho","Placeholde"],"id":-5,"label":"","line":"Placeholder Placeholder Placeh","logo":"","poster":"","title":"Placehold"},{"airDate":"","backdrop":"","color":"","facts":["Placehol","Placeho","Placeholde"],"id":-6,"label":"","line":"Placeholder Placeholder Placeh","logo":"","poster":"","title":"Placeholder Pl"},{"airDate":"","backdrop":"","color":"","facts":["Placehol","Placeho","Placeholde"],"id":-7,"label":"","line":"Placeholder Placeholder Placeh","logo":"","poster":"","title":"Placeholder"}],"kind":"pick-one","subtitle":"","title":"Placeholder Placeholder"},{"failed":false,"items":[{"airDate":"","backdrop":"","color":"","facts":[],"id":-1,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Plac"},{"airDate":"","backdrop":"","color":"","facts":[],"id":-2,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Placeholder Placeho"},{"airDate":"","backdrop":"","color":"","facts":[],"id":-3,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Placeholder"},{"airDate":"","backdrop":"","color":"","facts":[],"id":-4,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Placehold"},{"airDate":"","backdrop":"","color":"","facts":[],"id":-5,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Placeholder Plac"},{"airDate":"","backdrop":"","color":"","facts":[],"id":-6,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Placeholder Pla"},{"airDate":"","backdrop":"","color":"","facts":[],"id":-7,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Placeholder "},{"airDate":"","backdrop":"","color":"","facts":[],"id":-8,"label":"Plac","line":"Plac","logo":"","poster":"","title":"Placeholder Place"}],"kind":"hidden-gems","subtitle":"Placeholder Placeholder Placeho","title":"Placeholder"},{"failed":false,"items":[{"airDate":"","backdrop":" ","color":"","facts":["Placeh"],"id":-1,"label":"Placeholder Placeholder","line":"Plac","logo":"","poster":"","title":"Placeholder Placeholder Placeholder Placeh"},{"airDate":"","backdrop":"","color":"","facts":["Place"],"id":-2,"label":"Placeholder Placeholder P","line":"Plac","logo":"","poster":"","title":"Placeholder"},{"airDate":"","backdrop":"","color":"","facts":["Place"],"id":-3,"label":"Placeholder Placeholder P","line":"Plac","logo":"","poster":"","title":"Placehol"},{"airDate":"","backdrop":"","color":"","facts":["Place"],"id":-4,"label":"Placeholder Placeholder Pl","line":"Plac","logo":"","poster":"","title":"Placeholde"},{"airDate":"","backdrop":"","color":"","facts":["Place"],"id":-5,"label":"Placeholder Placeholder P","line":"Plac","logo":"","poster":"","title":"Placehol"}],"kind":"new-this-week","subtitle":"Plac","title":"Placeholder P"},{"failed":false,"items":[{"airDate":"","backdrop":"","color":"","facts":["Plac Pla","Placeholder"],"id":-1,"label":"Placeholder","line":"","logo":"","poster":"","title":"Placeholder"},{"airDate":"","backdrop":"","color":"","facts":["Plac Pla","Placeholder"],"id":-2,"label":"Placeholder","line":"","logo":"","poster":"","title":"Placeholder"},{"airDate":"","backdrop":"","color":"","facts":["Plac Pla","Placeholder"],"id":-3,"label":"Placeholder","line":"","logo":"","poster":"","title":"Placeholder"},{"airDate":"","backdrop":"","color":"","facts":["Plac Pla","Placeholder"],"id":-4,"label":"Placeholder","line":"","logo":"","poster":"","title":"Placeholder"}],"kind":"premieres","subtitle":"Placeholder Placeholder Placeholder","title":"Placeholder"}]}
"""#

    static let series = #"""
{"art":{"backdrop":"","backdropColor":"","logo":"","poster":""},"cast":{"faces":[{"id":-1,"image":"","name":"Placeholder Placeh","role":"Placeholder Placeholder"},{"id":-2,"image":"","name":"Placeholder Placeh","role":"Placeholder Placeholder Pla"},{"id":-3,"image":"","name":"Placeholder","role":"Placeholder "},{"id":-4,"image":"","name":"Placeholder ","role":"Placeholder P"},{"id":-5,"image":"","name":"Placeholder ","role":"Placeholder Placeholder "}],"label":"Placeholder Placeholder Plac","more":"Plac"},"creators":[{"id":0,"name":"Placeholder Placeh"}],"description":"Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder Placeholder","facts":["2026","1 season","Placeholder"],"id":0,"imdb":{"rating":{"value":"Plac","votes":"Plac"},"url":""},"information":[{"label":"Placeholder Pl","value":"Placehol"},{"label":"Placeh","value":"Place"},{"label":"Plac","value":"Placehol"},{"label":"Place","value":"Placeholder Placeholder Pla"},{"label":"Placeholder Place","value":"Placeholder P"},{"label":"Placeholder Plac","value":"Placeho"},{"label":"Placehol","value":"Placeholder Placeholder Placeholder"},{"label":"Placeho","value":"Plac"}],"keywords":["Placeholder Place","Placeholde","Placeholder P","Placeholder Pla","Placehold","Placehold","Place","Placeholder P","Plac","Placeholder Plac","Placeholder Pl","Placeholder P","Placeholder","Placeholder ","Placeholder P","Place"],"recommendations":[{"id":-1,"poster":"","title":"Placeholde"},{"id":-2,"poster":"","title":"Placehold"},{"id":-3,"poster":"","title":"Placeholder Pl"},{"id":-4,"poster":"","title":"Placeholde"},{"id":-5,"poster":"","title":"Placehold"},{"id":-6,"poster":"","title":"Placeholder P"},{"id":-7,"poster":"","title":"Placeholder"},{"id":-8,"poster":"","title":"Plac"}],"seasons":[],"slug":"","title":"Placehol"}
"""#
}
