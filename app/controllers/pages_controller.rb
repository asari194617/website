# app/controllers/pages_controller.rb

class PagesController < ApplicationController
    def show
        pathname = params[:path]
        
        if (pathname == "") || (pathname == nil)
            pathname = "index"
        end
        # logger.debug("pathname:" + params[:path])
        # logger.debug("pathname:" + pathname)
        file_path = Rails.root.join('pages', (pathname + ".html"))
        include_file_path = Rails.root.join('include', 'page.html')

        if File.exist?(file_path) && !File.directory?(file_path)
            file_content = File.read(file_path)
            yaml_data = file_content.match(/---(.*?)---/m)[1]
            html_content = file_content.sub(/---(.*?)---/m, "")
            yaml_hash = YAML.safe_load(yaml_data)

            # include ファイルの読み込み
            include_content = File.read(include_file_path)

            # 最新のニュースのタイトルを取得
            latest_news_titles = latest_news_titles_action

            # {{content}} などをリクエストされたページの HTML に置き換える
            html_content_with_include = include_content.gsub('{{content}}', html_content)
            html_content_with_include = html_content_with_include.gsub('{{title}}', yaml_hash["title"])
            html_content_with_include = html_content_with_include.gsub('{{description}}', yaml_hash["description"])
            html_content_with_include = html_content_with_include.gsub('{{keywords}}', yaml_hash["keywords"])
            html_content_with_include = html_content_with_include.gsub('{{image}}', yaml_hash["image"])
            html_content_with_include = html_content_with_include.gsub('{{news}}', latest_news_titles.to_json)

            render html: html_content_with_include.html_safe
        else
            render plain: "File not found", status: :not_found
        end
    end

    def latest_news_titles_action
        news_directory = Rails.root.join('news')
        files = Dir.glob(File.join(news_directory, '*.md')).select { |file| File.file?(file) }
    
        # ファイルの作成日時で降順にソートして、最新の3つのファイルを取得し、タイトルを抽出して配列に格納する
        latest_files = files.sort_by { |file| File.mtime(file) }.reverse.take(3)
        latest_titles = latest_files.map do |file|
            file_content = File.read(file)
            yaml_data = file_content.match(/---(.*?)---/m)[1]
            yaml_hash = YAML.safe_load(yaml_data)
            yaml_hash['title']
        end
    
        latest_titles
    end
end