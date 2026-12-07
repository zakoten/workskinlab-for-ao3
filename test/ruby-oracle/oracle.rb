# Runs otwarchive's real cleaning code over test/corpus/cases.json and writes
# the snapshots the JavaScript tests compare against.
#
# Usage: bundle exec ruby oracle.rb <path to otwarchive>
require "bundler/setup"
require "active_support"
require "active_support/core_ext"
require "addressable/uri"
require "cgi"
require "css_parser"
require "json"
require "nokogiri"
require "ostruct"
require "sanitize"
require "uri"
require "yaml"

otw = File.expand_path(ARGV.fetch(0))
here = __dir__

settings = YAML.unsafe_load_file("#{otw}/config/config.yml")
# config.yml ships a placeholder; the app resolves relative images against AO3.
ArchiveConfig = OpenStruct.new(settings.merge("APP_URL" => "https://archiveofourown.org"))

# AO3 gives up after 1 s and rejects the value; a longer limit keeps the
# snapshot independent of how fast the machine is.
Regexp.timeout = 20.0

require "#{otw}/config/initializers/gem-plugin_config/sanitizer_config"
Dir["#{otw}/lib/otw_sanitize/*.rb"].sort.each { |file| require file }
require "#{otw}/lib/paragraph_maker"
require "#{otw}/lib/html_cleaner"
require "#{otw}/lib/css_cleaner"
require "#{here}/work_skin_stub"
require "#{otw}/app/models/work_skin"
require "#{here}/css_oracle"

cleaner = Object.new.extend(HtmlCleaner)
cases = JSON.parse(File.read("#{here}/../corpus/cases.json"))

def write(name, results)
  File.write("#{__dir__}/../snapshots/#{name}", "#{JSON.pretty_generate(results)}\n")
  puts "Wrote #{results.length} results to #{name}."
end

write("oracle-css.json", cases["css"].map { |input| { "input" => input }.merge(clean_work_skin(input)) })

html = cases["html"].map do |item|
  item.merge("html" => cleaner.sanitize_value(item["field"], item["value"]).to_s)
rescue StandardError => e
  item.merge("crash" => e.class.name)
end
write("oracle-html.json", html)
