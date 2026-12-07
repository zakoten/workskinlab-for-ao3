# Just enough of ActiveSupport to run css_cleaner.rb where the gem is not
# available (ruby.wasm). Native runs use the real gem.
class Object
  def blank?
    respond_to?(:empty?) ? !!empty? : !self
  end

  def present?
    !blank?
  end
end

class NilClass
  def blank?
    true
  end
end

class String
  def blank?
    empty? || match?(/\A[[:space:]]*\z/)
  end

  def exclude?(other)
    !include?(other)
  end
end

class Array
  def exclude?(item)
    !include?(item)
  end
end
