class ApplicationController < ActionController::Base
    before_action :log_access
    
    private
    
    def log_access
        user_agent = request.user_agent || "Unknown"
        referer = request.referer || "None"
        ACCESS_LOGGER.info("IP: #{request.remote_ip}, Method: #{request.method}, Path: #{request.fullpath}, Status: #{response.status}, User-Agent: #{user_agent}, Referer: #{referer}")
    end
end