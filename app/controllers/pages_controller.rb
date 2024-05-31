# app/controllers/pages_controller.rb

require "redcarpet"

class PagesController < ApplicationController
    def show
        logger.info(request.headers)
        pathname = params[:path]
        footer_news = ""
        news_parts = ""
        
        if (pathname == "") || (pathname == nil)
            pathname = "index"
        end

        if ((pathname.split('/'))[0] == "news") && ((pathname.split('/'))[1] != nil)
            extension = ".md"
            file_path = Rails.root.join(pathname + extension)
        else
            extension = ".html"
            file_path = Rails.root.join('pages', (pathname + extension))
        end
        
        
        logger.info("file_path:")
        logger.info(file_path)

        if File.exist?(file_path) && !File.directory?(file_path)
            processed_news = ""
            file_content = File.read(file_path)
            yaml_data = file_content.match(/---(.*?)---/m)[1]
            html_content = file_content.sub(/---(.*?)---/m, "")
            yaml_hash = YAML.safe_load(yaml_data)

            #ニュースの場合、mdをhtmlに変換
            if ((pathname.split('/'))[0] == "news") || ((pathname.split('/'))[1] != nil)
                markdown = Redcarpet::Markdown.new(Redcarpet::Render::HTML)
                html_content = markdown.render(html_content)
            end
            

            #n段階共通パーツに対応するための処理
            if yaml_hash["CommonParts"] != nil
                commonpartslist = (yaml_hash["CommonParts"].gsub(" ", "")).split('|')
            else
                commonpartslist = []
            end

            basehtml = html_content
            num = 0
            (commonpartslist.size).times do
                partsname = commonpartslist[commonpartslist.size - num - 1]
                commonparts = File.read(Rails.root.join('include', (partsname + ".html")))
                basehtml = commonparts.gsub("{{content}}", basehtml)
                num += 1
            end

            # ニュース
            num = 0
            news_cards = ""
            latest_news_titles = latest_news_titles_action
            latest_news_title = ""
            if latest_news_titles.size != 0
                (latest_news_titles.size).times do
                    latest_news_title = latest_news_titles[latest_news_titles.size - num - 1]
                    logger.info("latest_news_title:" + latest_news_title["link"])
                    link = latest_news_title["link"].sub(/\..*/, "")
                    news_parts = File.read(Rails.root.join('include', 'parts', 'news-card.html'))
                    processed_news = news_parts.gsub('{{title}}', latest_news_title["title"])
                    processed_news = processed_news.gsub('{{image}}', latest_news_title["image"])
                    processed_news = processed_news.gsub('{{topics}}', latest_news_title["topics"])
                    processed_news = processed_news.gsub('{{date}}', latest_news_title["date"])
                    processed_news = processed_news.gsub('{{link}}', ("/news/" + link))
                    num += 1

                    if latest_news_title["tags"] != nil
                        tags = (latest_news_title["tags"].gsub(" ", "")).split(',')
                    else
                        tags = []
                    end

                    # タグを処理
                    tags_html = ""
                    tag_num = 0
                    (tags.size).times do
                        tag = tags[tags.size - tag_num - 1]
                        logger.info("tag:" + tag)
                        base_tags_html = '<div class="tag">{{tag}}</div>'
                        tag_html = base_tags_html.gsub('{{tag}}', tag)
                        tag_num += 1
                        tags_html = tags_html + tag_html
                    end

                    processed_news = processed_news.gsub('{{tags}}', tags_html)
                    news_cards = processed_news + news_cards
                end
                
            end

            all_news_cards = ""
            # /news/だった場合のみニュースをすべて抽出
            if ((pathname.split('/'))[0] == "news") && ((pathname.split('/'))[1] == nil)
                num = 0
                news_titles = latest_news_all_action
                news_title = ""
                if news_titles.size != 0
                    (news_titles.size).times do
                        news_title = news_titles[news_titles.size - num - 1]
                        processed_news = news_parts.gsub('{{title}}', news_title["title"])
                        processed_news = processed_news.gsub('{{image}}', news_title["image"])
                        processed_news = processed_news.gsub('{{topics}}', news_title["topics"])
                        processed_news = processed_news.gsub('{{date}}', news_title["date"])
                        processed_news = processed_news.gsub('{{link}}', ("/news/" + news_title["link"]))
                        num += 1

                        if news_title["tags"] != nil
                            tags = (news_title["tags"].gsub(" ", "")).split(',')
                        else
                            tags = []
                        end

                        # タグを処理
                        tags_html = ""
                        tag_num = 0
                        (tags.size).times do
                            tag = tags[tags.size - tag_num - 1]
                            logger.info("tag:" + tag)
                            base_tags_html = '<div class="tag">{{tag}}</div>'
                            tag_html = base_tags_html.gsub('{{tag}}', tag)
                            tag_num += 1
                            tags_html = tags_html + tag_html
                        end

                        processed_news = processed_news.gsub('{{tags}}', tags_html)
                        all_news_cards = processed_news + all_news_cards
                    end
                end
            end

            # フッターニュース
            num = 0
            latest_news_title = latest_news_titles_action[0]
            news_parts = File.read(Rails.root.join('include', 'parts', 'footer-news.html'))
            processed_news = news_parts.gsub('{{title}}', latest_news_title["title"])
            processed_news = processed_news.gsub('{{image}}', latest_news_title["image"])
            processed_news = processed_news.gsub('{{topics}}', latest_news_title["topics"])
            processed_news = processed_news.gsub('{{date}}', latest_news_title["date"])
            processed_news = processed_news.gsub('{{link}}', ("/news/" + latest_news_title["link"]))
            num += 1

            if latest_news_title["tags"] != nil
                tags = (latest_news_title["tags"].gsub(" ", "")).split(',')
            else
                tags = []
            end

            # タグを処理
            tags_html = ""
            tag_num = 0
            (tags.size).times do
                tag = tags[tags.size - tag_num - 1]
                base_tags_html = '<div class="tag">{{tag}}</div>'
                tag_html = base_tags_html.gsub('{{tag}}', tag)
                tag_num += 1
                tags_html = tags_html + tag_html
            end

            footer_news = processed_news.gsub('{{tags}}', tags_html)

            # canonical用に正しいURLを算出
            truepath = params[:path]
            if truepath != nil
                if truepath.try(:include?, ".")
                    truepath = truepath.sub(/\..*/, "")
                end

                if truepath.try(:include?, "index")
                    truepath = truepath.sub(/index.*/, "")
                end

                if truepath[-1] == "/"
                    truepath = truepath.chop
                end
            end
            
            if truepath == nil
                truepath = ""
            end

            # {{content}} などをリクエストされたページの HTML に置き換える
            html_content_with_include = basehtml.gsub('{{content}}', html_content)
            html_content_with_include = html_content_with_include.gsub('{{title}}', yaml_hash["title"])
            html_content_with_include = html_content_with_include.gsub('{{description}}', yaml_hash["description"])
            html_content_with_include = html_content_with_include.gsub('{{tags}}', yaml_hash["tags"])
            html_content_with_include = html_content_with_include.gsub('{{image}}', yaml_hash["image"])
            html_content_with_include = html_content_with_include.gsub('{{url}}', truepath)
            html_content_with_include = html_content_with_include.gsub('{{news}}', news_cards)
            html_content_with_include = html_content_with_include.gsub('{{footer-news}}', footer_news)
            # /news/配下だった場合のみ追加のYAMLをリプレイス
            if ((pathname.split('/'))[0] == "news") && ((pathname.split('/'))[1] != nil)
                html_content_with_include = html_content_with_include.gsub('{{topics}}', latest_news_title["topics"])
                html_content_with_include = html_content_with_include.gsub('{{date}}', latest_news_title["date"])
            end
            # /news/だった場合のみ追加のリプレイス
            if ((pathname.split('/'))[0] == "news") && ((pathname.split('/'))[1] == nil)
                logger.info("all_news_cards:" + all_news_cards)
                html_content_with_include = html_content_with_include.gsub('{{news-list}}', all_news_cards)
            end

            render html: html_content_with_include.html_safe
        else
            error_page = File.read(Rails.root.join("modules", "404.html"))
            render html: error_page.html_safe, status: :not_found
        end
    end

    def latest_news_titles_action
        news_directory = Rails.root.join('news')
        files = Dir.glob(File.join(news_directory, '*.md')).select { |file| File.file?(file) }
    
        # YAMLのdateで降順にソートして、最新の3つのファイルを取得し、タイトルを抽出して配列に格納する
        latest_files = files.sort_by { |file| (YAML.safe_load((File.read(file)).match(/---(.*?)---/m)[1])["date"]).gsub(".", "") }.reverse.take(3)
        latest_titles = latest_files.map do |file|
            file_content = File.read(file)
            yaml_data = file_content.match(/---(.*?)---/m)[1]
            yaml_hash = YAML.safe_load(yaml_data)
            file = (file.split('/')).last
            yaml_hash.store("link",file)
            yaml_hash
        end
    
        logger.info("latest_titles:")
        logger.info(latest_titles)
        logger.info("--latest_titles--")
        latest_titles
    end

    def latest_news_all_action
        news_directory = Rails.root.join('news')
        files = Dir.glob(File.join(news_directory, '*.md')).select { |file| File.file?(file) }

        # YAMLをから日付を取り出し、日付でソート
        files = files.sort_by { |file| (YAML.safe_load((File.read(file)).match(/---(.*?)---/m)[1])["date"]).gsub(".", "") }.reverse
    
        # ファイルの作成日時で降順にソートして、配列に格納する
        latest_files = files.map do |file|
            file_content = File.read(file)
            yaml_data = file_content.match(/---(.*?)---/m)[1]
            yaml_hash = YAML.safe_load(yaml_data)
            file = (file.split('/')).last
            yaml_hash.store("link",file)
            yaml_hash
        end
        
        latest_files
    end
end