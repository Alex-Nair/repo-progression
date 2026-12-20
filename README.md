<p align="center" width="100%">
  <img src="readme_title.png" alt="Logo">
</p>

# Description
Repo Progression is a simple website meant to provide a task and issue list for a github repository. It allows you to both organise your team's work, as well as keep pull requests relevant by making submissions to tasks and issues those very same pull requests.

You can use and try the website out for yourself [here](https://repo.alexnair.com/).

# How to Clone
1. Clone the Github repository.

2. Go into the folder and run `npm install` to get all of the packages.

3. Add a `.env` file, containing your SESSION_SECRET, GITHUB_TOKEN, and DATABASE_URL. Your SESSION_SECRET is a Base64 string that will be used for encoding passwords. Your GITHUB_TOKEN should be a Personal Access Token for your account. Finally, your DATABASE_URL should be a link to your PostgreSQL database.

4. Run `npm run dev` to start the website locally, or `npm run build` followed by `npm run start` to build the website and then run the finished, compiled version locally.

# Right of Use
Use of this website falls under the MIT License, which can be found [here](LICENSE.md).

# Contributions
Contributions are welcome, regardless of how they are done and what they add. I encourage you to create branches or forks of the project to your heart's content. If you feel like you've improved the website in some way, feel free to request a merge back to the main branch. I will, if I find time, review and either accept or reject the merge. Any merges with the main branch done will NOT be pushed to the live website, as that version is simply the base version without any extra modifications.
