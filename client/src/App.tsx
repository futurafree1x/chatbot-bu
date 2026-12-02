/**
 * @file Root component of the client. It owns the colour theme. Later steps add the error
 * boundary, the full header, the hash route and the chat view.
 */
import styles from './App.module.css';
import { ThemeToggle } from './components/ThemeToggle/ThemeToggle';
import { useTheme } from './hooks/useTheme';

/**
 * Top-level application component.
 *
 * The theme lives here, at the top, so every part of the app shares one setting (FR 4.6, 4.7).
 */


//function myFunction() {
  //let x = document.getElementById('myTopnav');
  //if (x.className === 'topnav') {
    //x.className += 'responsive';
  //} else {
    //x.className = 'topnav'
  //}
//}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const navHandler=()=>{
    let x = document.getElementById('myTopnav')!;
    if (x.className === 'topnav') {
      x.className += 'responsive'
    } else {
      x.className = 'topnav';
    }
  };

function MenuIcon() {
  return <i className='fa fa-bars' aria-hidden='true'/>;
}

  //class NavHandler {
    //constructor() {
      //let btn = document.getElementById('thingeh');
      //btn.addEventListener('click', (e:Event) => this.getTrainingName(4));
    //}
  //}

  return (
    <div>
      <div className={styles.topnav} id='myTopnav'>
        <a href='./App.tsx'>Home</a>
        <a href='./App.tsx'>Chat</a>
        <a>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </a>
        <a className='icon' id='thingeh' onClick={navHandler}>
          <MenuIcon />
        </a>
      </div>
      <div className={styles.app}>
        <header className={styles.header}>
          <h1 className={styles.title}>Talk to Jimi Hendrix</h1>
        </header>
        <main className={styles.main}>
          <p>The conversation will appear here.</p>
        </main>
      </div>
    </div>
  );
}
