# The minimum Rails surface app/models/work_skin.rb touches when loaded.
module SkinCacheHelper; end

class Skin
  include CssCleaner
  attr_accessor :css, :errors

  def self.has_many(*); end
  def self.after_save(*); end
end
