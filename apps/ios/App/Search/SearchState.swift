import Core
import SwiftUI

enum SearchState {
    case idle, loading
    case results(SearchResults)
    case failed(String)
}
