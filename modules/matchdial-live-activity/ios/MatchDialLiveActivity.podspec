Pod::Spec.new do |s|
  s.name = 'MatchDialLiveActivity'
  s.version = '1.0.0'
  s.summary = 'MatchDial ActivityKit integration'
  s.description = 'Local Expo module for MatchDial Live Activities'
  s.license = { :type => 'MIT' }
  s.author = 'MatchDial'
  s.homepage = 'https://github.com/kaplanmustafa/MatchDial'
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.source = { :git => 'https://github.com/kaplanmustafa/MatchDial.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.{h,m,mm,swift}'
  s.frameworks = 'ActivityKit', 'Security'
end

