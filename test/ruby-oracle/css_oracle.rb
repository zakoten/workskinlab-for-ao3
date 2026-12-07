# Runs otwarchive's real WorkSkin cleaning on one CSS input.
# Expects CssCleaner and app/models/work_skin.rb to be loaded already.
class OracleErrors
  attr_reader :list

  def initialize
    @list = []
  end

  def add(_attribute, key, params = {})
    @list << [key.to_s, params.to_h { |k, v| [k.to_s, v.to_s] }]
  end
end

def clean_work_skin(css)
  skin = WorkSkin.new
  skin.css = css.dup
  skin.errors = OracleErrors.new
  skin.clean_css
  # WorkSkin#clean_css leaves blank CSS untouched.
  { "css" => css.blank? ? "" : skin.css, "errors" => skin.errors.list }
rescue ArgumentError, EncodingError => e
  { "crash" => e.class.name }
end
