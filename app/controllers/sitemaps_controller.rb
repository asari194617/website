class SitemapsController < ApplicationController
    include Rails.application.routes.url_helpers
    
    def show
        @pages = fetch_all_pages
        respond_to do |format|
            format.xml
        end
    end
    
    private
    
    def fetch_all_pages
        pages = []
        
        # /news ディレクトリのファイルを取得
        news_directory = Rails.root.join("news")
        news_files = Dir.glob(File.join(news_directory, "*.md")).select { |file| File.file?(file) }
        news_files.each do |file|
            file_content = File.read(file)
            yaml_data = file_content.match(/---(.*?)---/m)[1]
            yaml_hash = YAML.safe_load(yaml_data)
            title = yaml_hash["title"]
            date = yaml_hash["date"]
            url = url_for(controller: "xmlnews", action: "show", id: File.basename(file, ".md"), only_path: false)
            url = url.sub("/xmlnews/", "/news/")
            url = url.sub("www.", "")
            url = url.sub("asari-web.com.", "asari-web.com")
            pages << { title: title, date: date, url: url }
        end
        
        # /pages ディレクトリのファイルを取得
        pages_directory = Rails.root.join("pages")
        page_files = Dir.glob(File.join(pages_directory, "*.html")).select { |file| File.file?(file) }
        page_files.each do |file|
            file_content = File.read(file)
            yaml_data = file_content.match(/---(.*?)---/m)[1]
            yaml_hash = YAML.safe_load(yaml_data)
            title = yaml_hash["title"]
            date = yaml_hash["date"]
            url = url_for(controller: "pages", action: "show", path: File.basename(file, ".html"), only_path: false)
            pages << { title: title, date: date, url: url }
        end
        
        pages
    end
end
