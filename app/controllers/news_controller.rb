# app/controllers/news_controller.rb
require "redcarpet"

class NewsController < ApplicationController
    def show
        filepath = Rails.root.join("news", params[:path] + ".md")
        include_file_path = Rails.root.join("include", "news.html")

        file_content = File.read(filepath)
        yaml_data = file_content.match(/---(.*?)---/m)[1]
        html_content = file_content.sub(/---(.*?)---/m, "")
        yaml_hash = YAML.safe_load(yaml_data)

        markdown = Redcarpet::Markdown.new(Redcarpet::Render::HTML)
        html_content = markdown.render(html_content)

        include_content = File.read(include_file_path)

        # {{content}} などをリクエストされたページの HTML に置き換える
        html_content_with_include = include_content.gsub('{{content}}', html_content)
        html_content_with_include = html_content_with_include.gsub('{{title}}', yaml_hash["title"])
        html_content_with_include = html_content_with_include.gsub('{{description}}', yaml_hash["description"])
        html_content_with_include = html_content_with_include.gsub('{{keywords}}', yaml_hash["keywords"])
        html_content_with_include = html_content_with_include.gsub('{{image}}', yaml_hash["image"])

        render html: html_content_with_include.html_safe
    end
end